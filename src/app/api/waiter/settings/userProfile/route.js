import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
export async function GET(req) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  try {
    const preferences = await prisma.userSettings.findUnique({
      where: {
        userId: userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
          },
        },
      },
    });
    return NextResponse.json(preferences);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { error: "Failed to fetch preferences" },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const waiterId = session?.user?.id;
  const role = session?.user?.role;
  if (!waiterId || (role !== "waiter" && role !== "kitchen")) {
    return NextResponse.json(
      { error: "This action is only for waiter and kitchen" },
      { status: 403 }
    );
  }
  const body = await req.json();
  const { newPassword, oldPassword } = body;
  try {
    const waiter = await prisma.user.findUnique({
      where: {
        id: waiterId,
      },
      select: {
        password: true,
      },
    });
    const isMatch = await bcrypt.compare(oldPassword, waiter.password);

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
