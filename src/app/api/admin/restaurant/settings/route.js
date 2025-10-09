import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";


export async function GET(req) {
  try {
    const session = await getServerSession(authOptions);
     const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

    const restaurantId = session.user.restaurantId;

    const settings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId },
    });


    return NextResponse.json(settings);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Error" }, { status: 500 });
  }
}
export async function PATCH(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const restaurantId = session.user.restaurantId;
    const body = await req.json();

    const updated = await prisma.restaurantSettings.update({
      where: { restaurantId },
      data: body, 
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Error" }, { status: 500 });
  }
}
