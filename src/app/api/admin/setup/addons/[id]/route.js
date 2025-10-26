import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];
  const restaurantId = session?.user?.restaurantId;
  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const body = await req.json();
    const { name, price, dishIds, recipeItems } = body;

    if (!name ) {
      return NextResponse.json({ error: "Name and restaurantId are required" }, { status: 400 });
    }

    // Use a transaction to ensure all operations succeed
    const addon = await prisma.$transaction(async (tx) => {
      // Create the addon
      const newAddon = await tx.addOn.create({
        data: {
          name,
          price,
          restaurantId,
        },
      });

      // Connect the new addon to the specified dishes
      if (dishIds && dishIds.length > 0) {
        await tx.dishAddOn.createMany({
          data: dishIds.map((dishId) => ({
            dishId: dishId,
            addOnId: newAddon.id,
          })),
        });
      }

      // Create recipe items if provided
      if (recipeItems && recipeItems.length > 0) {
        await tx.addOnRecipe.createMany({
          data: recipeItems.map((item) => ({
            addOnId: newAddon.id,
            ingredientId: item.ingredientId,
            quantity: item.quantity,
            unitId: item.unitId,
            isOptional: item.isOptional || false,
            notes: item.notes || null,
            wasteFactor: item.wasteFactor || 0,
          })),
        });
      }

      return newAddon;
    });

    return NextResponse.json({ success: true, addon }, { status: 201 });
  } catch (err) {
    console.error("Create AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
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
    const { name, price, dishIds, recipeItems } = body;
    const id = parseInt(params.id);

    if (!id) {
      return NextResponse.json({ error: "ID is required for update" }, { status: 400 });
    }

    const updatedAddon = await prisma.$transaction(async (tx) => {
      // Update the basic addon info
      const updatedAddon = await tx.addOn.update({
        where: { id },
        data: {
          name,
          price,
        },
      });

      // Update dish connections
      if (dishIds) {
        // First, remove all existing dish connections
        await tx.dishAddOn.deleteMany({
          where: { addOnId: id },
        });

        // Then create new connections
        if (dishIds.length > 0) {
          await tx.dishAddOn.createMany({
            data: dishIds.map((dishId) => ({
              dishId: dishId,
              addOnId: id,
            })),
          });
        }
      }

      // Update recipe items if provided
      if (recipeItems) {
        // First, remove all existing recipe items
        await tx.addOnRecipe.deleteMany({
          where: { addOnId: id },
        });

        // Then create new recipe items
        if (recipeItems.length > 0) {
          await tx.addOnRecipe.createMany({
            data: recipeItems.map((item) => ({
              addOnId: id,
              ingredientId: item.ingredientId,
              quantity: item.quantity,
              unitId: item.unitId,
              isOptional: item.isOptional || false,
              notes: item.notes || null,
              wasteFactor: item.wasteFactor || 0,
            })),
          });
        }
      }

      return updatedAddon;
    });

    return NextResponse.json({ success: true, addon: updatedAddon });
  } catch (err) {
    console.error("Update AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id = parseInt(params.id);
  const restaurantId = session?.user?.restaurantId;

  try {
    // Check if the add-on is associated with any dishes or order items
    const associatedRecords = await prisma.dishAddOn.count({
      where: { addOnId: id },
    });

    const isUsedInOrders = await prisma.orderItemAddOn.count({
      where: { addOnId: id }
    });
    
    // If it's used anywhere, perform a soft delete
    if (associatedRecords > 0 || isUsedInOrders > 0) {
      const softDeletedAddon = await prisma.addOn.update({
        where: { id, restaurantId },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
        },
      });
      if (!softDeletedAddon) {
        return NextResponse.json({ error: "Addon not found or unauthorized" }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        message: "Addon soft-deleted due to existing associations.",
      }, { status: 200 });
    }

    // If not used anywhere, perform a hard delete
    // First delete related recipe items
    await prisma.addOnRecipe.deleteMany({
      where: { addOnId: id },
    });

    // Then delete the addon
    await prisma.addOn.delete({
      where: { id, restaurantId },
    });

    return NextResponse.json({ success: true, message: "Addon deleted permanently." }, { status: 200 });

  } catch (error) {
    console.error("Addon deletion failed:", error);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}