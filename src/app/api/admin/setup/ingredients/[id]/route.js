import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

// PATCH — update ingredient
export async function PATCH(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
    const allowedRoles = ["owner", "manager"];

    if (!session || !allowedRoles.includes(session.user?.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { id: rawId } = await params;
    const id = Number(rawId);
    const restaurantId = session.user.restaurantId;

    if (!id || isNaN(id)) {
      return NextResponse.json({ error: "Invalid ingredient ID" }, { status: 400 });
    }

    const existing = await prisma.ingredient.findFirst({
      where: { id, restaurantId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Ingredient not found" }, { status: 404 });
    }

    const body = await req.json();

    const updatedIngredient = await prisma.ingredient.update({
      where: { id },
      data: {
        name: body.name,
        unitId: body.unitId ? Number(body.unitId) : undefined,
        quantity: body.quantity ? Number(body.quantity) : undefined,
        costPerUnit: body.costPerUnit ? Number(body.costPerUnit) : undefined,
        minStock: body.minStock ? Number(body.minStock) : undefined,
        categoryId: body.categoryId ? Number(body.categoryId) : undefined,
      },
    });

    return NextResponse.json(updatedIngredient);
  } catch (error) {
    console.error("Error updating ingredient:", error);
    return NextResponse.json({ error: "Error updating ingredient" }, { status: 500 });
  }
}

// DELETE — soft delete ingredient
export async function DELETE(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
    const allowedRoles = ["owner", "manager"];

    if (!session || !allowedRoles.includes(session.user?.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { id: rawId } = await params;
    const id = Number(rawId);
    const restaurantId = session.user.restaurantId;

    if (!id || isNaN(id)) {
      return NextResponse.json({ error: "Invalid ingredient ID" }, { status: 400 });
    }

    const existing = await prisma.ingredient.findFirst({
      where: { id, restaurantId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Ingredient not found" }, { status: 404 });
    }

    // Soft delete (set isDeleted=true)
    const deletedIngredient = await prisma.ingredient.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });

    return NextResponse.json(deletedIngredient);
  } catch (error) {
    console.error("Error deleting ingredient:", error);
    return new NextResponse("Error deleting ingredient", { status: 500 });
  }
}
