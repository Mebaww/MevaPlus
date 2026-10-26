import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { jsonError, jsonSuccess } from "@/lib/api";
import { signSocketToken, SOCKET_TOKEN_TTL_MS } from "@/lib/socket-token";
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
    console.error("Socket token generation failed:", error);
    return jsonError("Real-time service is not configured.", 503);
  }
}
