import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

import { addFoodSchema, updateFoodSchema } from "@/lib/schema/forms";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);

  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();

    const parsed = addFoodSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation Failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (!session.user.restaurantId) {
      return NextResponse.json(
        { error: "User has no associated business" },
        { status: 400 }
      );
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
        restaurantId: session.user.restaurantId,
      },
    });

    return NextResponse.json({ success: true, food: newFood }, { status: 200 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const body = await req.json();

    const parsed = updateFoodSchema.safeParse(body);
    if (!parsed.success) {
      // Create a more readable error object
      const fieldErrors = parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
        received: body[issue.path[0]],
      }));

      console.error("PATCH Validation Failed:", fieldErrors);

      return NextResponse.json(
        {
          error: "Validation Failed",
          details: fieldErrors,
        },
        { status: 400 }
      );
    }

    const existingDish = await prisma.dish.findUnique({
      where: { id },
    });

    if (!existingDish || existingDish.restaurantId !== session.user.restaurantId) {
      return NextResponse.json(
        { error: "Dish not found or access denied" },
        { status: 404 }
      );
    }

    const data = parsed.data;
    const updatedDish = await prisma.dish.update({
      where: { id },
      data: {
        name: data.name,
        price: data.price,
        description: data.description,
        categoryId: data.categoryId ? parseInt(data.categoryId, 10) : undefined,
        available: data.isAvailable,
        isFasting: data.isFasting,
        image: data.imageUrl,
      },
    });

    return NextResponse.json(
      { success: true, dish: updatedDish },
      { status: 200 }
    );
  } catch (err) {
    console.error("PATCH Server Error:", err);
    return NextResponse.json(
      { error: "Server Error", message: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  try {
    const { id: rawId } = await params;
    const id = parseInt(rawId, 10);

    // Verify the dish exists and belongs to the user's restaurant
    const existingDish = await prisma.dish.findUnique({
      where: { id },
      select: { restaurantId: true },
    });

    if (!existingDish || existingDish.restaurantId !== session.user.restaurantId) {
      return NextResponse.json(
        { error: "Dish not found or access denied" },
        { status: 404 }
      );
    }
    
    // Attempt a hard delete first
    await prisma.dish.delete({
      where: { id },
    });

    return NextResponse.json(
      { success: true, message: "Dish deleted permanently" },
      { status: 200 }
    );
  } catch (err) {
    // If the error is a foreign key constraint violation (P2003)
    if (err.code === 'P2003') {
      // Perform a soft delete instead
      try {
        await prisma.dish.update({
          where: { id: parseInt(params.id) },
          data: {
            isDeleted: true,
            deletedAt: new Date()
          },
        });
        return NextResponse.json(
          { success: true, message: "Dish soft-deleted due to existing orders" },
          { status: 200 }
        );
      } catch (updateErr) {
        console.error("Soft delete failed:", updateErr);
        return NextResponse.json(
          { error: "Server Error", message: "Failed to perform soft delete" },
          { status: 500 }
        );
      }
    } else {
    
      console.error(err);
      return NextResponse.json(
        { error: "Server Error", message: err.message },
        { status: 500 }
      );
    }
  }
}
