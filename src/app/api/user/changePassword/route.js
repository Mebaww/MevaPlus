import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import {bcrypt} from "bcrypt"

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  const role = session?.user?.role;
  const body = await req.json();
  const allowedUsers = ["waiter", "cashier", "kitchen", "manager"];
  if (!allowedUsers.includes(role)) {
    return NextResponse.json(
      { error: "You are not authorized to change the password" },
      { status: 403 }
    );
  }
  const { newPassword, oldPassword } = body;
  try {
    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        password: true,
      },
    });
    const isMatch = await bcrypt.compare(oldPassword, user.password);

    if (!isMatch) {
      return NextResponse.json(
        { error: "Old password is incorrect" },
        { status: 400 }
      );
    }

    const newHashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: waiterId },
      data: {
        password: newHashedPassword,
      },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { error: "Failed to change password" },
      { status: 500 }
    );
  }
}