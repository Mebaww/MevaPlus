
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request, { params }) {
  const { token } = await params;

  if (!token || isNaN(Number(token))) {
    return NextResponse.json({ error: "Missing or invalid token" }, { status: 400 });
  }

  const invite = await prisma.invite.findUnique({
    where: { id: Number(token) },
    include: { restaurant: true },
  });

  const isExpired = !invite || invite.accepted || new Date() > invite.expiresAt;

  if (isExpired) {
    return NextResponse.json({ error: "Invalid or expired invitation" }, { status: 404 });
  }

  return NextResponse.json({
    email: invite.email,
    role: invite.role,
    restaurantName: invite.restaurant?.name,
    restaurantLogo: invite.restaurant?.logo,
  }, { status: 200 });
}