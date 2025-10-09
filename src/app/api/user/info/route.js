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
            personalPhone: true,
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


