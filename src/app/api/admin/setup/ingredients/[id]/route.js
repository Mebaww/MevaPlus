import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

// PATCH — update ingredient
export async function PATCH(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
    // Check authentication
    const allowedRoles = ["owner", "manager"]
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

    const { id } = params;
    const body = await req.json();

    const updatedIngredient = await prisma.ingredient.update({
      where: { id: Number(id) },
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
    return new NextResponse("Error updating ingredient", { status: 500 });
  }
}

// DELETE — soft delete ingredient
export async function DELETE(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return new NextResponse("Unauthorized", { status: 401 });

    const { id } = params;

    // Soft delete (set isDeleted=true)
    const deletedIngredient = await prisma.ingredient.update({
      where: { id: Number(id) },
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
