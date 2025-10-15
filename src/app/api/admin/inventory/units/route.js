import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  const session = getServerSession(authOptions);

  const restaurantId = session?.user?.restaurantId;
  try {
    const units = await prisma.unit.findMany({
      where: { isDeleted: false, restaurantId },
    });

    return NextResponse.json({ success: true, units });
  } catch (error) {
    return NextResponse.json(error);
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);

  const restaurantId = session.user.restaurantId
  try {
    const body = await req.json();
    const { name, symbol, unitType } = body;

    if (!name || !symbol || !unitType) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const unit = await prisma.unit.create({
      data: {
        name,
        symbol,
        unitType,
        restaurantId
      },
    });

    return NextResponse.json({ data: unit }, { status: 201 });
  } catch (error) {
    console.error("Error creating unit:", error);
    return NextResponse.json(
      { error: "Something went wrong", details: error.message },
      { status: 500 }
    );
  }
}
