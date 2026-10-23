import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function GET(request, { params }) {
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

    return jsonSuccess({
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
