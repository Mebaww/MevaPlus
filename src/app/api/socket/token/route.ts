import { NextResponse } from "next/server";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { signSocketToken } from "@/lib/socket-token";

export async function GET() {
  const session = await getServerSession(authOptions as AuthOptions);

  if (!session || !session.user || !session.user.restaurantId) {
    return NextResponse.json(
      { error: "Authentication required to connect to real-time events." },
      { status: 401 }
    );
  }

  const token = signSocketToken({
    userId: String(session.user.id),
    restaurantId: session.user.restaurantId,
    role: session.user.role,
  });

  return NextResponse.json({
    success: true,
    token,
    restaurantId: session.user.restaurantId,
  });
}
