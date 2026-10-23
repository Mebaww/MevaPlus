import crypto from "crypto";

export interface SocketTokenPayload {
  userId: string;
  restaurantId: number | string;
  role?: string;
  exp: number;
}

export function getSocketSecret(): string {
  return (
    process.env.SOCKET_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "mevaplus-default-socket-key-for-development"
  );
}

/**
 * Signs a tamper-proof, time-bound token for WebSocket authentication.
 */
export function signSocketToken(
  payload: Omit<SocketTokenPayload, "exp"> & { exp?: number },
  secret: string = getSocketSecret()
): string {
  const fullPayload: SocketTokenPayload = {
    ...payload,
    exp: payload.exp || Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

/**
 * Verifies and decodes a WebSocket authentication token using timing-safe comparison.
 */
export function verifySocketToken(
  token: string,
  secret: string = getSocketSecret()
): SocketTokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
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
    if (!payload.restaurantId || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
