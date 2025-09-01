import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req) {
  const session = await getServerSession(authOptions);
  const userId = session.user.id;
  if (!userId) {
    return NextResponse.json(
      { message: "User not authenticated" },
      { status: 401 }
    );
  }
  const body = await req.json();

  try {
    await prisma.userSettings.update({
      where: {
        userId: session.user.id,
      },
      data: body,
    });

    return NextResponse.json({ message: "Settings updated successfully" }, {status: 200});
  } catch (error) {
    return NextResponse.json(
      { message: "Error updating settings" },
      { status: 500 }
    );
  }
}
