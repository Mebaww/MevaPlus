import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(req) {
  const restaurantId = 5;
  try {
    const units = await prisma.unit.findMany({
      where: { isDeleted: false, restaurantId },
    });

   return NextResponse.json({ units }, { status: 200 });
  } catch (error) {
   return NextResponse.json(error)
  }
}

export async function POST(req) {
  try {
    const restaurantId = 5;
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
        restaurantId,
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
