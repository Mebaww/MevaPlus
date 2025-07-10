import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

import { addFoodSchema, updateFoodSchema } from "@/lib/schema/forms"; // You might want a separate update schema if needed
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  if (session.user.role !== "owner") {
    return new Response("Forbidden: Only owners can add dishes.", { status: 403 });
  }

  try {
    const body = await req.json();

    const parsed = addFoodSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Validation Failed" }, { status: 400 });
    }

    const data = parsed.data;

    const newFood = await prisma.dish.create({
      data: {
        name: data.name,
        price: data.price,
        description: data.description,
        categoryId: parseInt(data.categoryId),
        isFasting: data.isFasting,
        available: data.isAvailable,
        image: data.imageUrl || "",
      },
    });

    return NextResponse.json({ success: true, food: newFood }, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}



export async function PUT(req, { params }) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  if (session.user.role !== "owner") {
    return new Response("Forbidden: Only owners can update dishes.", { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json();

    const parsed = updateFoodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation Failed" }, { status: 400 });
    }

    const data = parsed.data;

    const updatedDish = await prisma.dish.update({
      where: { id: Number(id) },
      data: {
        name: data.name,
        price: data.price,
        description: data.description,
        categoryId: parseInt(data.categoryId),
        isFasting: data.isFasting,
        available: data.isAvailable,
      },
    });

    return NextResponse.json({ success: true, dish: updatedDish }, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  if (session.user.role !== "owner") {
    return new Response("Forbidden: Only owners can delete dishes.", { status: 403 });
  }

  try {
    const { id } = await params;

    await prisma.dish.delete({
      where: { id: Number(id) },
    });

    return NextResponse.json({ success: true, message: "Dish deleted" }, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
