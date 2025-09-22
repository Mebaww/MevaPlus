import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    // The request should now contain an array of dish IDs
    const { name, dishIds = [], minSelect, maxSelect, required, options = [] } = body;

    if (!name || !restaurantId) {
      return NextResponse.json({ error: "Name and restaurantId are required" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Step 1: Create the ModifierGroup
      const newGroup = await tx.modifierGroup.create({
        data: {
          name,
          restaurantId,
          minSelect,
          maxSelect,
          required,
        },
      });

      // Step 2: Create the ModifierOptions associated with the new group
      if (options.length > 0) {
        await tx.modifierOption.createMany({
          data: options.map((opt) => ({
            name: opt.name,
            price: opt.price ?? 0,
            modifierGroupId: newGroup.id,
          })),
        });
      }

      // Step 3: Connect the group to the selected dishes using the junction table
      if (dishIds.length > 0) {
        await tx.dishModifierGroup.createMany({
          data: dishIds.map((dishId) => ({
            dishId,
            modifierGroupId: newGroup.id,
          })),
        });
      }

      // Return the newly created group with its options and dish relations
      return await tx.modifierGroup.findUnique({
        where: { id: newGroup.id },
        include: {
          options: { where: { isDeleted: false } },
          dishes: { include: { dish: true } },
        },
      });
    });

    return NextResponse.json({ success: true, modifierGroup: result }, { status: 201 });
  } catch (error) {
    console.error("Create modifierGroup error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id = parseInt(params.id);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid ID provided." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const { name, dishIds = [], minSelect, maxSelect, required, options = [] } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required for update" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Step 1: Update the ModifierGroup itself
      const updatedGroup = await tx.modifierGroup.update({
        where: { id },
        data: { name, minSelect, maxSelect, required },
      });

      // Step 2: Handle ModifierOptions (create, update, soft delete)
      const existingOptions = await tx.modifierOption.findMany({ where: { modifierGroupId: id } });
      const incomingOptionIds = new Set(options.map(opt => opt.id).filter(Boolean));

      // Soft delete options that are not in the incoming list
      const toSoftDeleteIds = existingOptions
        .filter(opt => !incomingOptionIds.has(opt.id))
        .map(opt => opt.id);

      if (toSoftDeleteIds.length > 0) {
        await tx.modifierOption.updateMany({
          where: { id: { in: toSoftDeleteIds } },
          data: { isDeleted: true, deletedAt: new Date() },
        });
      }

      // Upsert (update or create) the incoming options
      for (const opt of options) {
        if (opt.id) {
          // Update existing option
          await tx.modifierOption.update({
            where: { id: opt.id, modifierGroupId: id },
            data: { name: opt.name, price: opt.price ?? 0 },
          });
        } else {
          // Create new option
          await tx.modifierOption.create({
            data: { name: opt.name, price: opt.price ?? 0, modifierGroupId: id },
          });
        }
      }

      // Step 3: Manage the many-to-many relationship with dishes
      // Delete existing dish links and create new ones
      await tx.dishModifierGroup.deleteMany({
        where: { modifierGroupId: id },
      });
      if (dishIds.length > 0) {
        await tx.dishModifierGroup.createMany({
          data: dishIds.map((dishId) => ({
            dishId,
            modifierGroupId: id,
          })),
        });
      }

      // Fetch the updated group for the response
      return await tx.modifierGroup.findUnique({
        where: { id },
        include: {
          options: { where: { isDeleted: false } },
          dishes: { include: { dish: true } },
        },
      });
    });

    return NextResponse.json({ success: true, modifierGroup: updated });
  } catch (error) {
    console.error("Update modifierGroup error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id = parseInt(params.id);

  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  try {
    // Check for existing associations
    const hasDishLinks = await prisma.dishModifierGroup.count({ where: { modifierGroupId: id } });
    const isUsedInOrders = await prisma.orderItemModifierOption.count({ where: { modifierGroupId: id } });

    // Perform a soft delete if the group is linked to dishes or used in orders
    if (hasDishLinks > 0 || isUsedInOrders > 0) {
      await prisma.$transaction(async (tx) => {
        // Soft delete the group
        await tx.modifierGroup.update({
          where: { id },
          data: { isDeleted: true, deletedAt: new Date() },
        });

        // Soft delete all associated options
        await tx.modifierOption.updateMany({
          where: { modifierGroupId: id },
          data: { isDeleted: true, deletedAt: new Date() },
        });
      });

      return NextResponse.json({
        success: true,
        message: "Modifier group and its options soft-deleted due to existing associations.",
      }, { status: 200 });
    }

    // If no associations exist, perform a hard delete
    await prisma.$transaction(async (tx) => {
      await tx.modifierOption.deleteMany({ where: { modifierGroupId: id } });
      await tx.modifierGroup.delete({ where: { id } });
    });

    return NextResponse.json({ success: true, message: "Modifier group and its options deleted permanently." }, { status: 200 });
  } catch (error) {
    console.error("Delete modifierGroup error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}