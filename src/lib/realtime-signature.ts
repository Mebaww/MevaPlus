import crypto from "crypto";

/**
 * Signature envelope for the internal realtime webhook.
 *
 * The shared `INTERNAL_BROADCAST_KEY` authenticates the caller, but a static
 * header alone can be replayed forever if it ever leaks (logs, a proxy trace, a
 * misconfigured client). Signing `timestamp + "." + rawBody` makes every request
 * expire, and binding the signature to the exact bytes prevents an attacker
 * from swapping the body while keeping the signature.
 */

/** How far the socket server tolerates clock skew between services. */
export const BROADCAST_CLOCK_SKEW_MS = 120_000;

export function signBroadcastPayload(
  key: string,
  timestamp: string,
  rawBody: string
): string {
  return crypto
    .createHmac("sha256", key)
    .update(`${timestamp}.${rawBody}`)
    .digest("base64url");
}

export function safeCompare(left: unknown, right: unknown): boolean {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyBroadcastSignature({
  key,
  timestamp,
  rawBody,
  signature,
  now = Date.now(),
}: {
  key: string;
  timestamp: string;
  rawBody: string;
  signature: unknown;
  now?: number;
}): boolean {
  if (!timestamp || !/^\d+$/.test(timestamp)) return false;

  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt)) return false;
  if (Math.abs(now - sentAt) > BROADCAST_CLOCK_SKEW_MS) return false;

  const expected = signBroadcastPayload(key, timestamp, rawBody);
  return safeCompare(signature, expected);
}
