import { NextRequest } from "next/server";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { jsonError, jsonSuccess } from "@/lib/api";
import {
  getInternalBroadcastKey,
  getInternalBroadcastKeyInfo,
  getSocketSecretInfo,
  signSocketToken,
} from "@/lib/socket-token";
import { resolveRealtimeBaseUrl } from "@/lib/realtime";
import type {
  RealtimeDiagnosticCheck,
  RealtimeDiagnosticsReport,
  RealtimeHandshakeResult,
  RealtimeProbeResult,
} from "@/types/socket-diagnostics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROBE_TIMEOUT_MS = 5_000;
const HANDSHAKE_TIMEOUT_MS = 8_000;

function normalizeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return trimmed.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

async function probe(
  url: string,
  headers: Record<string, string> = {}
): Promise<RealtimeProbeResult> {
  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    const latencyMs = Date.now() - startedAt;
    const text = await response.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // Keep the raw text: an HTML error page is itself useful evidence.
      if (text.length > 500) body = `${text.slice(0, 500)}…`;
    }
    return {
      url,
      ok: response.ok,
      status: response.status,
      latencyMs,
      body,
      error: null,
    };
  } catch (error) {
    return {
      url,
      ok: false,
      status: null,
      latencyMs: Date.now() - startedAt,
      body: null,
      error:
        error instanceof Error
          ? `${error.name}: ${error.message}`
          : String(error),
    };
  }
}

/**
 * Performs a real Socket.IO handshake with a freshly signed token.
 *
 * This is the only check that reproduces exactly what the browser does, so it
 * separates "the app signs tokens the socket service rejects" (secret
 * mismatch) from "the browser cannot reach the service at all" (URL, CSP,
 * proxy or cold start).
 */
async function attemptHandshake(
  url: string | null,
  token: string | null
): Promise<RealtimeHandshakeResult> {
  if (!url || !token) {
    return { attempted: false, ok: false, result: "skipped", latencyMs: null };
  }

  const startedAt = Date.now();

  try {
    const { io } = await import("socket.io-client");
    const socket = io(url, {
      transports: ["websocket"],
      reconnection: false,
      timeout: HANDSHAKE_TIMEOUT_MS,
      auth: { token },
    });

    return await new Promise<RealtimeHandshakeResult>((resolve) => {
      let settled = false;
      const finish = (result: RealtimeHandshakeResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.close();
        resolve(result);
      };

      const timer = setTimeout(
        () =>
          finish({
            attempted: true,
            ok: false,
            result: "timeout",
            latencyMs: Date.now() - startedAt,
          }),
        HANDSHAKE_TIMEOUT_MS + 1_000
      );

      socket.on("connect", () =>
        finish({
          attempted: true,
          ok: true,
          result: "connected",
          latencyMs: Date.now() - startedAt,
        })
      );

      socket.on("connect_error", (error: Error) =>
        finish({
          attempted: true,
          ok: false,
          result: `rejected: ${error?.message || "unknown error"}`,
          latencyMs: Date.now() - startedAt,
        })
      );
    });
  } catch (error) {
    return {
      attempted: true,
      ok: false,
      result: `client error: ${error instanceof Error ? error.message : String(error)}`,
      latencyMs: Date.now() - startedAt,
    };
  }
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions as AuthOptions);

  if (!session?.user?.restaurantId) {
    return jsonError("Authentication required to run realtime diagnostics.", 401);
  }

  const params = request.nextUrl.searchParams;
  const browserReportedUrl = normalizeHttpUrl(params.get("url"));
  const browserOrigin = params.get("origin")?.slice(0, 200) ?? null;

  const serverResolvedUrl = resolveRealtimeBaseUrl();
  const buildTimeSocketUrl = process.env.NEXT_PUBLIC_SOCKET_URL ?? null;
  const socketSecret = getSocketSecretInfo();
  const broadcastKey = getInternalBroadcastKeyInfo();
  const internalKey = getInternalBroadcastKey();

  // Prefer the exact URL the browser uses; fall back to the server's view so
  // the report still says something useful if the client omitted it.
  const targetUrl = browserReportedUrl ?? serverResolvedUrl;

  const health = targetUrl ? await probe(`${targetUrl}/health`) : null;

  const diagnosticsResponse =
    targetUrl && internalKey
      ? await probe(`${targetUrl}/diagnostics`, { "x-internal-key": internalKey })
      : null;

  const socketDiagnostics =
    diagnosticsResponse?.ok && diagnosticsResponse.body && typeof diagnosticsResponse.body === "object"
      ? (diagnosticsResponse.body as {
          auth?: {
            secretSource?: string | null;
            secretFingerprint?: string | null;
            broadcastKeyFingerprint?: string | null;
          };
        })
      : null;

  const socketSecretFingerprint = socketDiagnostics?.auth?.secretFingerprint ?? null;
  const socketBroadcastFingerprint =
    socketDiagnostics?.auth?.broadcastKeyFingerprint ?? null;

  const secretsMatch =
    socketSecretFingerprint && socketSecret.fingerprint
      ? socketSecretFingerprint === socketSecret.fingerprint
      : null;
  const broadcastKeysMatch =
    socketBroadcastFingerprint && broadcastKey.fingerprint
      ? socketBroadcastFingerprint === broadcastKey.fingerprint
      : null;

  // Sign a token exactly like `/api/socket/token` does for the browser.
  let token: string | null = null;
  let tokenError: string | null = null;
  try {
    token = signSocketToken({
      userId: String(session.user.id),
      restaurantId: session.user.restaurantId,
      role: session.user.role,
    });
  } catch (error) {
    tokenError = error instanceof Error ? error.message : String(error);
  }

  const handshake = await attemptHandshake(targetUrl, token);

  const checks: RealtimeDiagnosticCheck[] = [];

  checks.push({
    id: "socket-url",
    label: "Browser has a socket URL",
    ok: Boolean(buildTimeSocketUrl || browserReportedUrl),
    detail: buildTimeSocketUrl
      ? `NEXT_PUBLIC_SOCKET_URL was inlined at build time: ${buildTimeSocketUrl}`
      : "NEXT_PUBLIC_SOCKET_URL was empty when the app was built; the browser falls back to its own origin.",
  });

  checks.push({
    id: "secret-configured",
    label: "App has an explicit signing secret",
    ok: socketSecret.ready,
    detail: socketSecret.ready
      ? `${socketSecret.source} (${socketSecret.length} chars, ${socketSecret.fingerprint})`
      : socketSecret.problem?.message ??
        "SOCKET_SECRET is missing or shorter than 32 characters, so token signing fails.",
  });

  checks.push({
    id: "token-signing",
    label: "App can sign a socket token",
    ok: Boolean(token),
    detail: token
      ? `Signed for tenant ${session.user.restaurantId}.`
      : `Signing failed: ${tokenError ?? "unknown error"}`,
  });

  checks.push({
    id: "reachable",
    label: "Socket service is reachable",
    ok: Boolean(health?.ok),
    detail: health
      ? health.ok
        ? `HTTP ${health.status} in ${health.latencyMs}ms (${health.url})`
        : `${health.error ?? `HTTP ${health.status}`} (${health.url})`
      : "No target URL resolved.",
  });

  checks.push({
    id: "diagnostics-endpoint",
    label: "Socket service diagnostics available",
    ok: Boolean(socketDiagnostics),
    detail:
      diagnosticsResponse?.ok && socketDiagnostics
        ? "Realtime service reported its configuration."
        : diagnosticsResponse?.status === 403
          ? "Rejected the internal key: INTERNAL_BROADCAST_KEY differs between the app and the socket service."
          : "Could not read /diagnostics (older socket deployment or unreachable).",
  });

  checks.push({
    id: "secret-match",
    label: "Signing secrets match",
    ok: secretsMatch === true,
    detail:
      secretsMatch === null
        ? "Cannot compare: one side did not report a fingerprint."
        : secretsMatch
          ? `Both deployments use ${socketSecret.fingerprint}.`
          : `App=${socketSecret.fingerprint ?? "none"} vs socket=${socketSecretFingerprint ?? "none"}. ` +
            "Tokens will always be rejected. Re-enter the value on both hosts (no surrounding quotes, " +
            "no trailing whitespace) and redeploy — existing deployments keep the old environment.",
  });

  checks.push({
    id: "broadcast-key-match",
    label: "Broadcast keys match",
    ok: broadcastKeysMatch === true,
    detail:
      broadcastKeysMatch === null
        ? "Cannot compare: one side did not report a fingerprint."
        : broadcastKeysMatch
          ? "Realtime broadcasts will be accepted."
          : `App=${broadcastKey.fingerprint ?? "none"} vs socket=${socketBroadcastFingerprint ?? "none"}. Server-to-server events will be rejected (live UI will never update).`,
  });

  checks.push({
    id: "handshake",
    label: "End-to-end handshake",
    ok: handshake.ok,
    detail: handshake.attempted
      ? `${handshake.result}${handshake.latencyMs !== null ? ` (${handshake.latencyMs}ms)` : ""}`
      : "Skipped because the app could not sign a token.",
  });

  if (browserReportedUrl && serverResolvedUrl && browserReportedUrl !== serverResolvedUrl) {
    checks.push({
      id: "url-consistency",
      label: "Browser and server use the same URL",
      ok: false,
      detail: `Browser=${browserReportedUrl} vs server=${serverResolvedUrl}. Server-to-server broadcasts may go to a different deployment than the one clients connect to.`,
    });
  }

  const firstFailure = checks.find((check) => !check.ok);
  const verdict = firstFailure
    ? `${firstFailure.label} failed: ${firstFailure.detail}`
    : "Realtime is healthy: secrets match, the service is reachable, and a real handshake succeeded.";

  const report: RealtimeDiagnosticsReport = {
    generatedAt: new Date().toISOString(),
    app: {
      nodeEnv: process.env.NODE_ENV ?? null,
      serverResolvedUrl: serverResolvedUrl ?? null,
      buildTimeSocketUrl,
      browserReportedUrl,
      browserOrigin,
      transports: ["websocket"],
      socketSecret,
      broadcastKey,
      tokenSigning: {
        ok: Boolean(token),
        error: tokenError,
        restaurantId: session.user.restaurantId,
      },
    },
    socketServer: {
      health,
      diagnostics: diagnosticsResponse,
      secretSource: socketDiagnostics?.auth?.secretSource ?? null,
      secretFingerprint: socketSecretFingerprint,
      broadcastKeyFingerprint: socketBroadcastFingerprint,
    },
    handshake,
    secretsMatch,
    broadcastKeysMatch,
    checks,
    verdict,
  };

  return jsonSuccess<RealtimeDiagnosticsReport>(report, {
    headers: { "cache-control": "no-store" },
  });
}
