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

export type SocketSecretSource = "SOCKET_SECRET" | "NEXTAUTH_SECRET" | null;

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
 * Resolves the socket signing secret.
 *
 * There is deliberately **no hardcoded fallback**: a public default would let
 * anyone forge a token for any tenant. When no secret is configured the
 * function returns `null` and every sign/verify operation fails closed.
 */
function getSocketSecret(): string | null {
  const secret = process.env.SOCKET_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) return null;
  return secret;
}

/**
 * Reports which variable supplied the signing secret. Mirrors
 * `getSocketSecret()` exactly, including its rule that a present-but-too-short
 * SOCKET_SECRET blocks the NEXTAUTH_SECRET fallback.
 */
export function getSocketSecretSource(): SocketSecretSource {
  const explicit = process.env.SOCKET_SECRET;
  if (explicit) return explicit.length >= MIN_SECRET_LENGTH ? "SOCKET_SECRET" : null;

  const fallback = process.env.NEXTAUTH_SECRET;
  if (fallback) return fallback.length >= MIN_SECRET_LENGTH ? "NEXTAUTH_SECRET" : null;

  return null;
}

export interface SecretInfo {
  ready: boolean;
  source: SocketSecretSource;
  length: number;
  fingerprint: string | null;
}

/** Non-sensitive description of the app's realtime signing configuration. */
export function getSocketSecretInfo(): SecretInfo {
  const secret = getSocketSecret();
  return {
    ready: Boolean(secret),
    source: getSocketSecretSource(),
    length: secret?.length ?? 0,
    fingerprint: fingerprintSecret(secret),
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
  return {
    source: process.env.INTERNAL_BROADCAST_KEY ? "INTERNAL_BROADCAST_KEY" : "derived",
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
  if (explicit && explicit.length >= MIN_SECRET_LENGTH) return explicit;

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
    throw new Error(
      "Socket signing secret is not configured. Set SOCKET_SECRET (or NEXTAUTH_SECRET) to a value of at least 32 characters."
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
