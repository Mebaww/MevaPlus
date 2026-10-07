import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import bcrypt from "bcrypt"
import { NextResponse } from "next/server";


export async function POST(req) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const role = session.user.role;
  const allowedUsers = ["waiter", "cashier", "kitchen", "manager", "owner"];

  if (!allowedUsers.includes(role)) {
    return NextResponse.json(
      { error: "You are not authorized to change the PIN" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { newPin, oldPin } = body;

    if (!newPin || typeof newPin !== "string" || !/^\d{4,6}$/.test(newPin)) {
      return NextResponse.json(
        { error: "New PIN must be between 4 and 6 digits" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { pinCode: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // If user already has a PIN, verify the old PIN
    if (user.pinCode) {
      if (!oldPin) {
        return NextResponse.json(
          { error: "Old PIN is required" },
          { status: 400 }
        );
      }

      const isMatch = await bcrypt.compare(String(oldPin), user.pinCode);
      if (!isMatch) {
        return NextResponse.json(
          { error: "Old PIN is incorrect" },
          { status: 400 }
        );
      }
    }

    const newHashedPin = await bcrypt.hash(newPin, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { pinCode: newHashedPin },
    });

    return NextResponse.json({ success: true, message: "PIN updated successfully" });
  } catch (error) {
    console.error("Change PIN error:", error);
    return NextResponse.json(
      { error: "Failed to update PIN" },
      { status: 500 }
    );
  }
}

