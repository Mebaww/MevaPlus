
import prisma from "@/lib/prisma";

export async function GET(request, { params }) {
  const { token } = params;

  if (!token) {
    return new Response(
      JSON.stringify({ error: "Missing token" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const invite = await prisma.invite.findUnique({
    where: { id: Number(token) },
    include: { business: true },
  });

  const isExpired = !invite || invite.accepted || new Date() > invite.expiresAt;

  if (isExpired) {
    return new Response(
      JSON.stringify({ error: "Invalid or expired invitation" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      email: invite.email,
      role: invite.role,
      restaurantName: invite.business?.business_name,
      restaurantLogo: invite.business?.logo,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}