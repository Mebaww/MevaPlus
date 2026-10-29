"use client";

import { useEffect, useRef, useState } from "react";
import {
  io,
  type ManagerOptions,
  type SocketOptions,
} from "socket.io-client";
import type { ApiEnvelope } from "@/lib/api-client";
import type { SocketTokenResponse } from "@/types/api-contracts";
import type { TypedSocket, UseSocketReturn } from "@/types/socket";
import {
  logSocket,
  registerReconnectHandler,
  resolveSocketUrl,
  setSocketStatus,
  setSocketToken,
} from "@/lib/socket-diagnostics";

/**
 * In development we deliberately prefer the local realtime server even when a
 * hosted URL is present in `.env` (which is normally meant for production).
 * Use NEXT_PUBLIC_SOCKET_URL_DEV to point dev at a different socket server.
 */
const SOCKET_URL = resolveSocketUrl();

/** Re-auth with a fresh token at most once per cooldown to avoid a tight loop. */
const AUTH_RETRY_COOLDOWN_MS = 5_000;

/** Refresh the 30-minute token well before it expires. */
const TOKEN_CACHE_MS = 20 * 60 * 1000;

/** Retry the token request after a transient failure (deploy in progress, cold start). */
const TOKEN_FETCH_RETRY_MS = 15_000;

const SOCKET_OPTIONS: Partial<ManagerOptions & SocketOptions> = {
  // The server only accepts the WebSocket transport.
  transports: ["websocket"],
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  reconnectionDelayMax: 5_000,
  randomizationFactor: 0.5,
  timeout: 10_000,
};

let globalSocket: TypedSocket | null = null;
let managerInstrumented = false;
let activeSubscribers = 0;
let cachedToken: string | null = null;
let cachedTokenRestaurantId: string | number | null = null;
let tokenExpiresAt = 0;
let lastAuthToken: string | null = null;

function clearCachedToken(): void {
  cachedToken = null;
  cachedTokenRestaurantId = null;
  tokenExpiresAt = 0;
}

/**
 * Completely resets and disconnects any active socket session and clears cached tokens.
 * Called during user logout or tenant switch to prevent cross-tenant data leaks.
 */
export function resetSocketSession(): void {
  if (globalSocket) {
    try {
      globalSocket.disconnect();
    } catch {
      // Ignore disconnection errors during cleanup
    }
    globalSocket = null;
  }
  clearCachedToken();
  lastAuthToken = null;
  activeSubscribers = 0;
  managerInstrumented = false;
}

interface TokenResult {
  token: string | null;
  /** `false` when retrying cannot help (e.g. the session is gone). */
  retryable: boolean;
}

async function fetchSocketToken(
  expectedRoomId?: string | number | null
): Promise<TokenResult> {
  const isMatch =
    !expectedRoomId ||
    !cachedTokenRestaurantId ||
    String(cachedTokenRestaurantId) === String(expectedRoomId);

  if (cachedToken && Date.now() < tokenExpiresAt && isMatch) {
    logSocket("info", "token:cache", `reusing cached token for tenant ${cachedTokenRestaurantId}`);
    return { token: cachedToken, retryable: true };
  }

  // A cached token for another tenant must never be reused.
  if (!isMatch) clearCachedToken();

  try {
    logSocket("info", "token:request", "GET /api/socket/token");
    const res = await fetch("/api/socket/token", { cache: "no-store" });

    if (!res.ok) {
      // The session is no longer valid. Do not tear down a socket other
      // components are still using; drop the stale token and let the expiry
      // sweep close the connection.
      clearCachedToken();

      const body = await res.text().catch(() => "");
      const detail = `HTTP ${res.status} ${res.statusText}${body ? ` — ${body.slice(0, 300)}` : ""}`;

      if (res.status === 401 || res.status === 403) {
        logSocket("error", "token:denied", `${detail} (session expired or not signed in)`);
        setSocketToken({ status: "unauthorized", detail });
        return { token: null, retryable: false };
      }

      if (res.status === 503) {
        logSocket(
          "error",
          "token:unavailable",
          `${detail} (the app's realtime signing secret is missing or invalid)`
        );
        setSocketToken({ status: "unavailable", detail });
        return { token: null, retryable: true };
      }

      logSocket("error", "token:failed", detail);
      setSocketToken({ status: "error", detail });
      return { token: null, retryable: true };
    }

    const payload = (await res.json()) as ApiEnvelope<SocketTokenResponse>;
    if (payload.success && payload.data.token) {
      cachedToken = payload.data.token;
      cachedTokenRestaurantId = payload.data.restaurantId;
      tokenExpiresAt = Date.now() + TOKEN_CACHE_MS;
      logSocket(
        "success",
        "token:ok",
        `tenant ${payload.data.restaurantId}, expires in ${payload.data.expiresIn}s`
      );
      setSocketToken({
        status: "ok",
        detail: `tenant ${payload.data.restaurantId}`,
      });
      return { token: payload.data.token, retryable: true };
    }

    const detail = !payload.success ? payload.error : "Response did not contain a token.";
    logSocket("error", "token:invalid-response", detail);
    setSocketToken({ status: "error", detail });
    return { token: null, retryable: true };
  } catch (err) {
    const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    logSocket("error", "token:network-error", detail);
    setSocketToken({ status: "network", detail });
    return { token: null, retryable: true };
  }
}

function instrumentManager(socket: TypedSocket): void {
  if (managerInstrumented) return;
  managerInstrumented = true;

  const manager = socket.io;
  manager.on("reconnect_attempt", (attempt: number) =>
    logSocket("info", "manager:reconnect_attempt", `attempt #${attempt}`)
  );
  manager.on("reconnect_error", (error: Error) =>
    logSocket("warn", "manager:reconnect_error", error)
  );
  manager.on("reconnect_failed", () =>
    logSocket("error", "manager:reconnect_failed", "reconnection attempts exhausted")
  );
  manager.on("error", (error: Error) =>
    logSocket("error", "manager:error", error)
  );
}

function getOrCreateSocket(): TypedSocket {
  if (!globalSocket) {
    const url =
      SOCKET_URL ||
      (typeof window !== "undefined" ? window.location.origin : "http://localhost:4000");

    if (!SOCKET_URL) {
      logSocket(
        "warn",
        "url:fallback",
        `NEXT_PUBLIC_SOCKET_URL was empty at build time; falling back to ${url}. ` +
          "This is almost always wrong in production."
      );
    } else {
      logSocket("info", "url:resolved", url);
    }

    globalSocket = io(url, SOCKET_OPTIONS);
    instrumentManager(globalSocket);
  }
  return globalSocket;
}

export function useSocket(roomId?: string | number | null): UseSocketReturn {
  const socket = getOrCreateSocket();
  const [isConnected, setIsConnected] = useState<boolean>(socket.connected);
  const [connectionEpoch, setConnectionEpoch] = useState(0);
  const hasConnectedRef = useRef<boolean>(socket.connected);

  useEffect(() => {
    activeSubscribers += 1;
    let cancelled = false;
    let lastAuthRetryAt = 0;
    let tokenRetryTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleTokenRetry = () => {
      if (cancelled || tokenRetryTimer) return;
      tokenRetryTimer = setTimeout(() => {
        tokenRetryTimer = null;
        if (cancelled) return;
        void connectWithToken();
      }, TOKEN_FETCH_RETRY_MS);
    };

    const clearTokenRetry = () => {
      if (tokenRetryTimer) {
        clearTimeout(tokenRetryTimer);
        tokenRetryTimer = null;
      }
    };

    const joinRoom = () => {
      if (roomId) socket.emit("join", roomId);
    };

    const connectWithToken = async (): Promise<void> => {
      setSocketStatus(socket.connected ? "connected" : "connecting");
      const result = await fetchSocketToken(roomId);
      if (cancelled) return;

      if (!result.token) {
        setIsConnected(false);
        setSocketStatus("error", "No socket token could be obtained.");
        // Without a token there is no connection attempt at all, so Socket.IO's
        // own backoff never runs. Retry here or the device stays offline until
        // the page is reloaded.
        if (result.retryable) scheduleTokenRetry();
        return;
      }

      const tokenChanged = lastAuthToken !== null && lastAuthToken !== result.token;
      lastAuthToken = result.token;
      socket.auth = { token: result.token };

      // A live socket authenticated for another tenant/token must be replaced
      // rather than patched, otherwise the server keeps the old room binding.
      if (socket.connected && tokenChanged) {
        logSocket("info", "socket:reauth", "token changed; reconnecting with the new tenant binding");
        socket.disconnect();
      }

      if (!socket.connected) {
        logSocket("info", "socket:connect", `connecting to ${SOCKET_URL || window.location.origin}`);
        socket.connect();
      } else {
        setIsConnected(true);
        setSocketStatus("connected");
        joinRoom();
      }
    };

    const onConnect = () => {
      clearTokenRetry();
      setIsConnected(true);
      setSocketStatus("connected");
      logSocket("success", "socket:connected", `id=${socket.id} transport=${socket.io.engine?.transport?.name ?? "unknown"}`);
      joinRoom();

      // The first connection is covered by the consumer's own initial fetch.
      // Every later connection means events may have been missed while
      // offline, so consumers refetch when this counter changes.
      if (hasConnectedRef.current) {
        setConnectionEpoch((epoch) => epoch + 1);
      } else {
        hasConnectedRef.current = true;
      }
    };

    const retryWithFreshToken = () => {
      const now = Date.now();
      if (now - lastAuthRetryAt < AUTH_RETRY_COOLDOWN_MS) return;
      lastAuthRetryAt = now;
      clearCachedToken();
      void connectWithToken();
    };

    const onDisconnect = (reason?: string) => {
      setIsConnected(false);
      setSocketStatus("disconnected");
      logSocket("warn", "socket:disconnected", reason ?? "unknown reason");

      // The server disconnects sockets whose token expired. Re-authenticate
      // with a fresh token instead of silently going offline.
      if (reason === "io server disconnect") {
        retryWithFreshToken();
      }
    };

    const onConnectError = (error: Error) => {
      const description = (error as Error & { description?: unknown }).description;
      const detail = [error?.message, description ? String(description) : null]
        .filter(Boolean)
        .join(" — ");

      setIsConnected(false);
      setSocketStatus("error", detail || "Connection failed");
      logSocket("error", "socket:connect_error", detail || error);

      // Middleware rejections ("Authentication failed") stop the automatic
      // reconnect loop, so retry once with a fresh token. Transport errors are
      // handled by socket.io's own backoff.
      if (/auth/i.test(error?.message ?? "")) {
        retryWithFreshToken();
      }
    };

    const reconnectNow = () => {
      clearCachedToken();
      clearTokenRetry();
      if (socket.connected) {
        logSocket("info", "reconnect", "forcing a fresh connection");
        socket.disconnect();
      }
      void connectWithToken();
    };
    registerReconnectHandler(reconnectNow);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    void connectWithToken();

    return () => {
      cancelled = true;
      clearTokenRetry();
      activeSubscribers = Math.max(0, activeSubscribers - 1);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);

      // Never emit `leave` here. The socket is shared by every component on
      // the page, so leaving the tenant room would silently unsubscribe the
      // components that are still mounted. Disconnect only when the last
      // subscriber unmounts.
      if (activeSubscribers === 0) {
        registerReconnectHandler(null);
        socket.disconnect();
      }
    };
  }, [roomId, socket]);

  return { socket, isConnected, connectionEpoch };
}
