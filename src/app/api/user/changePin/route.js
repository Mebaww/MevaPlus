import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import bcrypt from "bcrypt"
import { NextResponse } from "next/server";


export async function POST(req) {
  const session = await getServerSession(authOptions);
  const waiterId = session?.user?.id;
  const body = await req.json();
  const { newPin, oldPin } = body;
  const role = session?.user?.role;
    const allowedUsers = ["waiter", "cashier", "kitchen", "manager"];
    if (!allowedUsers.includes(role)) {
      return NextResponse.json(
        { error: "You are not authorized to change the PIN" },
        { status: 403 }
      );
    }
  try {
    const waiter = await prisma.user.findUnique({
      where: { id: waiterId },
      select: {
        pinCode: true,
      },
    });

    const isMatch = await bcrypt.compare(oldPin, waiter?.pinCode);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Old PIN is incorrect" },
        { status: 403 }
      );
    }
    const newHashedPin = await bcrypt.hash(newPin, 10);
    await prisma.user.update({
      where: { id: waiterId },
      data: { pinCode: newHashedPin },
    });
    return NextResponse.json({ message: "PIN updated successfully" });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update PIN" },
      { status: 500 }
    );
  }
}
