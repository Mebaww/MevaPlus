import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import InviteEmployeeEmail from "@/components/email/InviteEmployeeEmail";

export async function POST(req) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }

  // Roles allowed to invite
  const allowedRoles = ["owner", "manager"];
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { email, role } = await req.json();

  const validRoles = ["waiter", "kitchen", "manager", "cashier"];
  if (!validRoles.includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const restaurantId = session.user.restaurantId;
  if (!restaurantId) {
    return NextResponse.json({ error: "Missing Business ID" }, { status: 400 });
  }

  // 🔒 Block managers from inviting other managers
  if (session.user.role === "manager" && role === "manager") {
    return NextResponse.json(
      { error: "Managers cannot invite other managers." },
      { status: 403 }
    );
  }

  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 409 }
      );
    }

    const latestInvite = await prisma.invite.findFirst({
      where: { email, restaurantId },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();

    if (latestInvite) {
      const isExpired = latestInvite.expiresAt && now > latestInvite.expiresAt;

      if (latestInvite.accepted) {
        return NextResponse.json(
          { error: "This invite has already been accepted." },
          { status: 409 }
        );
      }

      if (!isExpired) {
        return NextResponse.json(
          {
            error: "An active invite already exists for this user.",
            inviteId: latestInvite.id,
          },
          { status: 409 }
        );
      }
    }

    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const newInvite = await prisma.invite.create({
      data: {
        email,
        role,
        restaurantId,
        expiresAt,
      },
    });

    const inviteLink = `${process.env.NEXT_PUBLIC_APP_URL}/invite/register?token=${newInvite.id}`;

    const emailComponent = InviteEmployeeEmail({
      email,
      role,
      restaurantName: session.user.restaurantName || "Your Restaurant",
      inviteLink,
      logoUrl:
        session.user.logo ||
        `${process.env.NEXT_PUBLIC_APP_URL}/default-logo.png`,
    });

    await sendEmail({
      to: email,
      subject: "You’ve been invited to MevaPlus!",
      react: emailComponent,
    });

    return NextResponse.json(
      { success: true, invite: newInvite },
      { status: 201 }
    );
  } catch (error) {
    console.error("Invite creation error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
