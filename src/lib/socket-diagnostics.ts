"use client";

/**
 * Client-side, always-on recorder for the realtime connection.
 *
 * The hook in `use-socket.ts` writes every meaningful lifecycle transition
 * here, so an "Offline" badge on a deployed device can be turned into an
 * actual explanation (wrong URL, rejected token, blocked transport, …) without
 * opening devtools. Nothing here is sent anywhere unless the user copies it.
 */

export type SocketLogLevel = "info" | "success" | "warn" | "error";

export interface SocketLogEntry {
  id: number;
  at: number;
  level: SocketLogLevel;
  event: string;
  detail?: string;
}

export type SocketConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

export type SocketTokenStatus =
  | "unknown"
  | "ok"
  | "unauthorized"
  | "unavailable"
  | "network"
  | "error";

export interface SocketDiagnosticsState {
  url: string;
  status: SocketConnectionStatus;
  lastError: string | null;
  token: { status: SocketTokenStatus; detail: string | null };
  entries: SocketLogEntry[];
}

const MAX_ENTRIES = 200;
const DEBUG_STORAGE_KEY = "mevaplus:socket-debug";
const DEBUG_QUERY_PARAM = "socketDebug";

/**
 * Resolves the URL the browser connects to.
 *
 * Mirrors the resolution used by `use-socket.ts`. In production an empty
 * `NEXT_PUBLIC_SOCKET_URL` silently falls back to the page origin, which is the
 * single most common reason a deployed app never reaches the socket service —
 * the diagnostics panel reports this explicitly.
 */
export function resolveSocketUrl(): string {
  if (process.env.NODE_ENV === "development") {
    return process.env.NEXT_PUBLIC_SOCKET_URL_DEV || "http://localhost:4000";
  }
  return process.env.NEXT_PUBLIC_SOCKET_URL || "";
}

const initialState: SocketDiagnosticsState = {
  url: resolveSocketUrl(),
  status: "idle",
  lastError: null,
  token: { status: "unknown", detail: null },
  entries: [],
};

let state: SocketDiagnosticsState = initialState;
let nextEntryId = 1;
const listeners = new Set<() => void>();

function commit(patch: Partial<SocketDiagnosticsState>): void {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export function subscribeSocketDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSocketDiagnostics(): SocketDiagnosticsState {
  return state;
}

export function getSocketDiagnosticsServerSnapshot(): SocketDiagnosticsState {
  return initialState;
}

export function logSocket(
  level: SocketLogLevel,
  event: string,
  detail?: unknown
): void {
  const message = formatDetail(detail);
  const entry: SocketLogEntry = {
    id: nextEntryId++,
    at: Date.now(),
    level,
    event,
    detail: message,
  };

  // Mirror to the browser console so a device can be diagnosed without opening
  // the panel. Development keeps the full trace; production keeps errors only.
  const shouldPrint =
    process.env.NODE_ENV !== "production" || level === "error";
  if (shouldPrint) {
    const line = `[realtime] ${event}${message ? ` — ${message}` : ""}`;
    if (level === "error") {
      console.error(`${line} (open ?socketDebug=1 for a full report)`);
    } else if (level === "warn") {
      console.warn(line);
    } else {
      console.info(line);
    }
  }

  const entries = [...state.entries, entry];
  commit({ entries: entries.length > MAX_ENTRIES ? entries.slice(-MAX_ENTRIES) : entries });
}

function formatDetail(detail: unknown): string | undefined {
  if (detail === undefined || detail === null || detail === "") return undefined;
  if (typeof detail === "string") return detail;
  if (detail instanceof Error) return `${detail.name}: ${detail.message}`;
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

export function setSocketStatus(
  status: SocketConnectionStatus,
  error?: string | null
): void {
  commit({ status, lastError: error ?? (status === "connected" ? null : state.lastError) });
}

export function setSocketToken(token: SocketDiagnosticsState["token"]): void {
  commit({ token });
}

export function resetSocketDiagnostics(): void {
  state = {
    ...initialState,
    url: resolveSocketUrl(),
    entries: [],
  };
  for (const listener of listeners) listener();
}

// ---------------------------------------------------------------------------
// Reconnect hook
// ---------------------------------------------------------------------------
/**
 * The panel cannot import the socket directly (that module is the hook itself),
 * so the hook registers the reconnect implementation here.
 */
let reconnectHandler: (() => void) | null = null;

export function registerReconnectHandler(handler: (() => void) | null): void {
  reconnectHandler = handler;
}

export function requestSocketReconnect(): void {
  if (reconnectHandler) {
    reconnectHandler();
    return;
  }
  logSocket("warn", "reconnect", "No active socket yet; open a realtime page first.");
}

// ---------------------------------------------------------------------------
// Debug panel visibility
// ---------------------------------------------------------------------------
/**
 * Enabled by `NEXT_PUBLIC_SOCKET_DEBUG=1`, or per-device with `?socketDebug=1`.
 * The query flag persists in localStorage so a shop tablet stays debuggable
 * after a reload; `?socketDebug=0` turns it off again.
 */
export function isSocketDebugEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_SOCKET_DEBUG === "1") return true;
  if (typeof window === "undefined") return false;

  try {
    const value = new URLSearchParams(window.location.search).get(DEBUG_QUERY_PARAM);
    if (value === "1") {
      window.localStorage.setItem(DEBUG_STORAGE_KEY, "1");
      return true;
    }
    if (value === "0") {
      window.localStorage.removeItem(DEBUG_STORAGE_KEY);
      return false;
    }
    return window.localStorage.getItem(DEBUG_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function formatSocketLogTime(at: number): string {
  const date = new Date(at);
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes()
  ).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}.${String(
    date.getMilliseconds()
  ).padStart(3, "0")}`;
}
