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

/**
 * In development we deliberately prefer the local realtime server even when a
 * hosted URL is present in `.env` (which is normally meant for production).
 * Use NEXT_PUBLIC_SOCKET_URL_DEV to point dev at a different socket server.
 */
const SOCKET_URL =
  process.env.NODE_ENV === "development"
    ? process.env.NEXT_PUBLIC_SOCKET_URL_DEV || "http://localhost:4000"
    : process.env.NEXT_PUBLIC_SOCKET_URL || "";

/** Re-auth with a fresh token at most once per cooldown to avoid a tight loop. */
const AUTH_RETRY_COOLDOWN_MS = 5_000;

/** Refresh the 30-minute token well before it expires. */
const TOKEN_CACHE_MS = 20 * 60 * 1000;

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
}

async function fetchSocketToken(
  expectedRoomId?: string | number | null
): Promise<string | null> {
  const isMatch =
    !expectedRoomId ||
    !cachedTokenRestaurantId ||
    String(cachedTokenRestaurantId) === String(expectedRoomId);

  if (cachedToken && Date.now() < tokenExpiresAt && isMatch) {
    return cachedToken;
  }

  // A cached token for another tenant must never be reused.
  if (!isMatch) clearCachedToken();

  try {
    const res = await fetch("/api/socket/token", { cache: "no-store" });
    if (!res.ok) {
      // The session is no longer valid. Do not tear down a socket other
      // components are still using; drop the stale token and let the expiry
      // sweep close the connection.
      clearCachedToken();
      return null;
    }
    const payload = (await res.json()) as ApiEnvelope<SocketTokenResponse>;
    if (payload.success && payload.data.token) {
      cachedToken = payload.data.token;
      cachedTokenRestaurantId = payload.data.restaurantId;
      tokenExpiresAt = Date.now() + TOKEN_CACHE_MS;
      return payload.data.token;
    }
  } catch (err) {
    console.error("Failed to fetch socket auth token:", err);
  }
  return null;
}

function getOrCreateSocket(): TypedSocket {
  if (!globalSocket) {
    globalSocket = io(
      SOCKET_URL ||
        (typeof window !== "undefined"
          ? window.location.origin
          : "http://localhost:4000"),
      SOCKET_OPTIONS
    );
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

    const joinRoom = () => {
      if (roomId) socket.emit("join", roomId);
    };

    const connectWithToken = async (): Promise<void> => {
      const token = await fetchSocketToken(roomId);
      if (cancelled) return;

      if (!token) {
        setIsConnected(false);
        return;
      }

      const tokenChanged = lastAuthToken !== null && lastAuthToken !== token;
      lastAuthToken = token;
      socket.auth = { token };

      // A live socket authenticated for another tenant/token must be replaced
      // rather than patched, otherwise the server keeps the old room binding.
      if (socket.connected && tokenChanged) {
        socket.disconnect();
      }

      if (!socket.connected) {
        socket.connect();
      } else {
        setIsConnected(true);
        joinRoom();
      }
    };

    const onConnect = () => {
      setIsConnected(true);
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

      // The server disconnects sockets whose token expired. Re-authenticate
      // with a fresh token instead of silently going offline.
      if (reason === "io server disconnect") {
        retryWithFreshToken();
      }
    };

    const onConnectError = (error: Error) => {
      setIsConnected(false);

      // Middleware rejections ("Authentication failed") stop the automatic
      // reconnect loop, so retry once with a fresh token. Transport errors are
      // handled by socket.io's own backoff.
      if (/auth/i.test(error?.message ?? "")) {
        retryWithFreshToken();
      }
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    void connectWithToken();

    return () => {
      cancelled = true;
      activeSubscribers = Math.max(0, activeSubscribers - 1);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);

      // Never emit `leave` here. The socket is shared by every component on
      // the page, so leaving the tenant room would silently unsubscribe the
      // components that are still mounted. Disconnect only when the last
      // subscriber unmounts.
      if (activeSubscribers === 0) {
        socket.disconnect();
      }
    };
  }, [roomId, socket]);

  return { socket, isConnected, connectionEpoch };
}
