import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { getClientIp, jsonError, jsonSuccess } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import type { InviteDetailsResponse } from "@/types/api-contracts";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const limit = rateLimit(`invite:check:${getClientIp(request)}`, {
    windowMs: 15 * 60 * 1000,
    max: 60,
  });
  if (!limit.allowed) {
    return jsonError("Too many attempts. Please try again later.", 429);
  }

  try {
    const { token } = await params;

    if (!token || typeof token !== "string" || token.length < 20 || token.length > 200) {
      return jsonError("Invalid token", 400);
    }

    const invite = await prisma.invite.findUnique({
      where: { token },
      include: { restaurant: { select: { name: true, logo: true } } },
    });

    const isExpired =
      !invite ||
      invite.accepted ||
      !invite.expiresAt ||
      new Date() > invite.expiresAt;

    if (isExpired) {
      return jsonError("Invalid or expired invitation", 404);
    }

    return jsonSuccess<InviteDetailsResponse>({
      email: invite.email,
      role: invite.role,
      restaurantName: invite.restaurant?.name,
      restaurantLogo: invite.restaurant?.logo,
    });
  } catch (error) {
    console.error("Invite token check error:", error);
    return jsonError("Failed to validate invitation", 500);
  }
}
