import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";

export async function POST(req) {
  try {
    const body = await req.json();
    const { email, name, phone, password } = body;

    if (!email || !name || !phone || !password) {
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

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        password: hashedPassword,
        role: invite.role,
        businessId: invite.businessId,
      },
    });

    // Mark invite as accepted
    await prisma.invite.update({
      where: { email },
      data: { accepted: true, name: name },
    });

    return NextResponse.json({ message: "User registered successfully", userId: user.id });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
