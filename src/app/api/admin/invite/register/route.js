import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";

export async function POST(req) {
  try {
    const body = await req.json();
    const { email, name, phone, password, pinCode } = body;

    if (!email || !name || !phone || !password || !pinCode) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Find the invite
    const invite = await prisma.invite.findUnique({
      where: { email },
    });

    if (!invite || invite.accepted) {
      return NextResponse.json({ error: "Invalid or already accepted invite" }, { status: 400 });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const hashedPin = await bcrypt.hash(pinCode.toString(), 10);
    // Create user

    const result = await prisma.$transaction(async (tx)=>{
      const user = await tx.user.create({
        data: {
          name,
          email,
          personalPhone: phone,
          pinCode: hashedPin,
          password: hashedPassword,
          role: invite.role,
          restaurantId: invite.restaurantId,
        },
      });

      const userSettings = await tx.userSettings.create({
        data: {
          user: {
            connect: { id: user.id },
          },
        },
      });

      // Mark invite as accepted
      await tx.invite.update({
        where: { email },
        data: { accepted: true, name: name },
      });

      return { user, userSettings };
    });

    return NextResponse.json({ message: "User registered successfully", userId: result.user.id });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
