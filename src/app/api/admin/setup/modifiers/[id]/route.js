import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    const { name, dishId, minSelect, maxSelect, required, options = [] } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const group = await tx.modifierGroup.create({
        data: { name, restaurantId, dishId, minSelect, maxSelect, required },
      });

      if (options.length > 0) {
        await tx.modifierOption.createMany({
          data: options.map((opt) => ({
            name: opt.name,
            price: opt.price ?? 0,
            modifierGroupId: group.id,
          })),
        });
      }

      return await tx.modifierGroup.findUnique({
        where: { id: group.id },
        include: { options: true },
      });
    });

    return NextResponse.json(
      { success: true, modifierGroup: result },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create modifierGroup error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id = parseInt(params.id);
  if (isNaN(id)) {
    return NextResponse.json(
      { error: "Invalid ID provided." },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const { name, dishId, minSelect, maxSelect, required, options = [] } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Name is required for update" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Step 1: Update the ModifierGroup itself
      await tx.modifierGroup.update({
        where: { id },
        data: { name, dishId, minSelect, maxSelect, required },
      });

      // Step 2: Handle ModifierOptions within the transaction

      // Fetch all existing options for this group
      const existingOptions = await tx.modifierOption.findMany({
        where: { modifierGroupId: id },
      });

      const existingMap = new Map(existingOptions.map((opt) => [opt.id, opt]));
      const incomingMap = new Map(
        options.filter((opt) => opt.id).map((opt) => [opt.id, opt])
      );

      // Soft delete options that were removed from the incoming list
      const toSoftDelete = existingOptions
        .filter((opt) => !incomingMap.has(opt.id))
        .map((opt) => opt.id);

      if (toSoftDelete.length > 0) {
        await tx.modifierOption.updateMany({
          where: { id: { in: toSoftDelete } },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });
      }

      // Update existing options that have changed
      const toUpdate = options.filter((opt) => {
        const existing = existingMap.get(opt.id);
        return (
          existing &&
          (existing.name !== opt.name || existing.price !== opt.price)
        );
      });

      for (const opt of toUpdate) {
        await tx.modifierOption.update({
          where: { id: opt.id },
          data: { name: opt.name, price: opt.price ?? 0 },
        });
      }

    // Create new options (no id)
      const toCreate = options.filter((opt) => !opt.id);
      if (toCreate.length > 0) {
        await tx.modifierOption.createMany({
          data: toCreate.map((opt) => ({
            name: opt.name,
            price: opt.price ?? 0,
            modifierGroupId: id,
          })),
        });
      }

      // Fetch the updated group with its options
      return await tx.modifierGroup.findUnique({
        where: { id },
        include: { options: true },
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
  const allowedRoles = ["owner"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id = parseInt(params.id);

  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  try {
    // Attempt a hard delete first
    await prisma.$transaction(async (tx) => {
      // Delete associated options first to avoid a foreign key constraint within the group
      await tx.modifierOption.deleteMany({
        where: { modifierGroupId: id },
      });

      // Then delete the modifier group
      await tx.modifierGroup.delete({
        where: { id },
      });
    });

    return NextResponse.json(
      { success: true, message: "Modifier group deleted permanently" },
      { status: 200 }
    );
  } catch (error) {
    // Check if the error is a foreign key constraint violation (e.g., linked to a dish)
    if (error.code === "P2003") {
      try {
        // Perform a soft delete instead
        await prisma.modifierGroup.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });
        return NextResponse.json(
          {
            success: true,
            message: "Modifier group soft-deleted due to existing links",
          },
          { status: 200 }
        );
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return NextResponse.json(
          { error: "Server Error", message: "Failed to perform soft delete" },
          { status: 500 }
        );
      }
    } else if (error.code === "P2025") {
      // Handle "not found" error separately for a clearer response
      return NextResponse.json(
        { error: "Modifier group not found" },
        { status: 404 }
      );
    } else {
      // Handle other unexpected errors
      console.error("Delete modifierGroup error:", error);
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  }
}
