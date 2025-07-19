import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

import { addFoodSchema, updateFoodSchema } from "@/lib/schema/forms";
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

    // Assuming session.user.businessId exists and is the business owner's business
    if (!session.user.businessId) {
      return NextResponse.json({ error: "User has no associated business" }, { status: 400 });
    }

    const newFood = await prisma.dish.create({
      data: {
        name: data.name,
        price: data.price,
        description: data.description,
        categoryId: parseInt(data.categoryId),
        isFasting: data.isFasting,
        available: data.isAvailable,
        image: data.imageUrl || "",
        businessId: session.user.businessId,  // <-- add this relation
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
    const { id } = params;
    const body = await req.json();

    const parsed = updateFoodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation Failed" }, { status: 400 });
    }

    // Verify dish belongs to user's business before updating
    const existingDish = await prisma.dish.findUnique({
      where: { id: Number(id) },
    });

    if (!existingDish || existingDish.businessId !== session.user.businessId) {
      return NextResponse.json({ error: "Dish not found or access denied" }, { status: 404 });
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
    const { id } = params;

    // Verify dish belongs to user's business before deleting
    const existingDish = await prisma.dish.findUnique({
      where: { id: Number(id) },
    });

    if (!existingDish || existingDish.businessId !== session.user.businessId) {
      return NextResponse.json({ error: "Dish not found or access denied" }, { status: 404 });
    }

    await prisma.dish.delete({
      where: { id: Number(id) },
    });

    return NextResponse.json({ success: true, message: "Dish deleted" }, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
