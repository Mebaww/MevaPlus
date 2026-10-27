import crypto from "crypto";

export interface SocketTokenPayload {
  userId: string;
  restaurantId: number | string;
  role?: string;
  exp: number;
}

/**
 * Minimum entropy we accept for a signing secret. Anything shorter is treated
 * as "not configured" so a weak/placeholder value can never be used in
 * production by accident.
 */
const MIN_SECRET_LENGTH = 32;

export const SOCKET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

export type SocketSecretSource = "SOCKET_SECRET" | null;

/**
 * Explains why a signing secret is unusable, without leaking the value.
 *
 * Surfaced by `/api/socket/token` (503) and `/api/socket/diagnostics` so a
 * deployment can be diagnosed from the browser instead of the host's shell.
 */
export interface SocketSecretProblem {
  code: "missing" | "too-short";
  message: string;
}

interface ResolvedSocketSecret {
  value: string | null;
  problem: SocketSecretProblem | null;
}

/**
 * Stable, non-reversible identifier for a configured secret.
 *
 * Two deployments compare fingerprints to prove they hold the *same* signing
 * secret without either one transmitting it. Keep this algorithm byte-for-byte
 * identical to `websocket/src/fingerprint.ts`.
 */
export function fingerprintSecret(
  secret: string | null | undefined
): string | null {
  if (!secret) return null;
  return `sha256:${crypto
    .createHash("sha256")
    .update(secret, "utf8")
    .digest("hex")
    .slice(0, 16)}`;
}

/**
 * Resolves the socket signing secret from `SOCKET_SECRET` only.
 *
 * There is deliberately **no fallback** — not to `NEXTAUTH_SECRET` and not to a
 * hardcoded default. The app and the realtime service are separate deployments;
 * a fallback lets them silently resolve *different* values while both still
 * look configured. That asymmetry is the exact failure mode that rejects every
 * socket with "Authentication failed", so this function fails closed instead.
 */
function resolveSocketSecret(): ResolvedSocketSecret {
  const raw = process.env.SOCKET_SECRET;

  if (!raw) {
    return {
      value: null,
      problem: {
        code: "missing",
        message:
          "SOCKET_SECRET is not set. It must be set to the exact same value on " +
          "the app and the realtime service (NEXTAUTH_SECRET is not used for " +
          "socket signing).",
      },
    };
  }

  if (raw.length < MIN_SECRET_LENGTH) {
    return {
      value: null,
      problem: {
        code: "too-short",
        message:
          `SOCKET_SECRET is only ${raw.length} characters; it must be at least ` +
          `${MIN_SECRET_LENGTH}. Check for a placeholder or a truncated paste.`,
      },
    };
  }

  return { value: raw, problem: null };
}

function getSocketSecret(): string | null {
  return resolveSocketSecret().value;
}

/** Reports which variable supplied the signing secret (`null` when unusable). */
export function getSocketSecretSource(): SocketSecretSource {
  return resolveSocketSecret().value ? "SOCKET_SECRET" : null;
}

/** Non-sensitive reason the signing secret is unusable, or `null` when ready. */
export function getSocketSecretProblem(): SocketSecretProblem | null {
  return resolveSocketSecret().problem;
}

export interface SecretInfo {
  ready: boolean;
  source: SocketSecretSource;
  length: number;
  fingerprint: string | null;
  /** Why the secret is unusable; `null` when `ready` is true. */
  problem: SocketSecretProblem | null;
}

/** Non-sensitive description of the app's realtime signing configuration. */
export function getSocketSecretInfo(): SecretInfo {
  const { value: secret, problem } = resolveSocketSecret();
  return {
    ready: Boolean(secret),
    source: secret ? "SOCKET_SECRET" : null,
    length: secret?.length ?? 0,
    fingerprint: fingerprintSecret(secret),
    problem,
  };
}

export interface BroadcastKeyInfo {
  source: "INTERNAL_BROADCAST_KEY" | "derived" | null;
  length: number;
  fingerprint: string | null;
}

/** Non-sensitive description of the app's broadcast authentication key. */
export function getInternalBroadcastKeyInfo(): BroadcastKeyInfo {
  const key = getInternalBroadcastKey();
  const explicit = process.env.INTERNAL_BROADCAST_KEY;

  const source: BroadcastKeyInfo["source"] = !key
    ? null
    : explicit && explicit.length >= MIN_SECRET_LENGTH
      ? "INTERNAL_BROADCAST_KEY"
      : "derived";

  return {
    source,
    length: key?.length ?? 0,
    fingerprint: fingerprintSecret(key),
  };
}

/**
 * Derives the key used to authenticate server-to-server broadcasts to the
 * realtime service. Uses a dedicated variable when provided, otherwise a
 * domain-separated derivation of the socket secret so a single secret is
 * enough to run the stack.
 */
export function getInternalBroadcastKey(): string | null {
  const explicit = process.env.INTERNAL_BROADCAST_KEY;
  if (explicit) {
    // A present-but-too-short key must not silently fall through to the derived
    // key: the other deployment may hold the explicit value, and the two would
    // then disagree without either side looking misconfigured.
    if (explicit.length < MIN_SECRET_LENGTH) return null;
    return explicit;
  }

  const secret = getSocketSecret();
  if (!secret) return null;

  return crypto
    .createHmac("sha256", secret)
    .update("mevaplus:internal-broadcast:v1")
    .digest("base64url");
}

/**
 * Signs a tamper-proof, time-bound token for WebSocket authentication.
 */
export function signSocketToken(
  payload: Omit<SocketTokenPayload, "exp"> & { exp?: number },
  secret?: string
): string {
  const resolved = secret ?? getSocketSecret();
  if (!resolved) {
    const problem = getSocketSecretProblem();
    throw new Error(
      problem?.message ??
        "Socket signing secret is not configured. Set SOCKET_SECRET to a value of at least 32 characters."
    );
  }

  const fullPayload: SocketTokenPayload = {
    ...payload,
    exp: payload.exp || Date.now() + SOCKET_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", resolved)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

/**
 * Verifies and decodes a WebSocket authentication token using timing-safe comparison.
 */
export function verifySocketToken(
  token: string,
  secret?: string
): SocketTokenPayload | null {
  if (!token || typeof token !== "string") return null;

  const resolved = secret ?? getSocketSecret();
  if (!resolved) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expectedSig = crypto
    .createHmac("sha256", resolved)
    .update(encoded)
    .digest("base64url");

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSig);
  if (
    sigBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload: SocketTokenPayload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );
    if (
      !payload.restaurantId ||
      !payload.exp ||
      !Number.isFinite(payload.exp) ||
      Date.now() > payload.exp
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
