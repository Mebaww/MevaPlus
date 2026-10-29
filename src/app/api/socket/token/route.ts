import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { jsonError, jsonSuccess } from "@/lib/api";
import {
  getSocketSecretInfo,
  signSocketToken,
  SOCKET_TOKEN_TTL_MS,
} from "@/lib/socket-token";
import type { SocketTokenResponse } from "@/types/api-contracts";

export async function GET() {
  const session = await getServerSession(authOptions as AuthOptions);

  if (!session?.user?.restaurantId) {
    return jsonError("Authentication required to connect to real-time events.", 401);
  }

  try {
    const token = signSocketToken({
      userId: String(session.user.id),
      restaurantId: session.user.restaurantId,
      role: session.user.role,
    });

    const data: SocketTokenResponse = {
      token,
      restaurantId: session.user.restaurantId,
      expiresIn: Math.floor(SOCKET_TOKEN_TTL_MS / 1000),
    };

    return jsonSuccess<SocketTokenResponse>(data, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    // Include the fingerprint (never the secret) so the browser debug panel and
    // the server logs can be compared with the realtime service's /diagnostics.
    const secret = getSocketSecretInfo();

    console.error("Socket token generation failed:", error, {
      ready: secret.ready,
      source: secret.source,
      length: secret.length,
      fingerprint: secret.fingerprint,
      problem: secret.problem?.code ?? null,
    });

    return jsonError(
      secret.problem?.message ?? "Real-time service is not configured.",
      503,
      {
        headers: { "cache-control": "no-store" },
        details: {
          socketSecret: {
            ready: secret.ready,
            source: secret.source,
            length: secret.length,
            fingerprint: secret.fingerprint,
            problem: secret.problem?.code ?? null,
          },
        },
      }
    );
  }
}
