import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const { name, price = 0, groupId, dishId, businessId,  } = body;

    if (!name || !businessId) {
      return NextResponse.json(
        { error: "Name and businessId are required" },
        { status: 400 }
      );
    }
    const addon = await prisma.addOn.create({
      data: {
        name,
        price,
        businessId,
        ...(dishId ? {dishId} : {}),
        ...(groupId ? { groupId } : {}) // include groupId only if present
      },
    });

    return NextResponse.json({ success: true, addon }, { status: 201 });
  } catch (err) {
    console.error("Create AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
