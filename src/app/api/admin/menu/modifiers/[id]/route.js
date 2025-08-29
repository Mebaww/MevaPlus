import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;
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
        data: { name, businessId, dishId, minSelect, maxSelect, required },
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

// PATCH a modifier group with smart option handling (update/create/delete)
export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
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

    const id = parseInt(params.id);
    if (!id || !name) {
      return NextResponse.json(
        { error: "ID and name are required for update" },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.modifierGroup.update({
        where: { id },
        data: { name, dishId, minSelect, maxSelect, required },
      });

      const existingOptions = await tx.modifierOption.findMany({
        where: { modifierGroupId: id },
      });

      const existingMap = new Map(existingOptions.map((opt) => [opt.id, opt]));
      const incomingMap = new Map(
        options.filter((opt) => opt.id).map((opt) => [opt.id, opt])
      );

      // 1. Delete removed options
      const toDelete = existingOptions
        .filter((opt) => !incomingMap.has(opt.id))
        .map((opt) => opt.id);

      if (toDelete.length > 0) {
        await tx.modifierOption.deleteMany({
          where: { id: { in: toDelete } },
        });
      }

      // 2. Update changed options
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

      // 3. Create new options (no id)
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

// DELETE a modifier group and its options transactionally
export async function DELETE(req, { params }) {
  const session = getServerSession(authOptions)
   const allowedRoles = ["owner"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const id = parseInt(params.id);

    if (!id) {
      return NextResponse.json(
        { error: "ID is required for delete" },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.modifierOption.deleteMany({
        where: { modifierGroupId: id },
      });

      await tx.modifierGroup.delete({
        where: { id },
      });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete modifierGroup error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
