import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// CREATE an addon
export async function POST(req) {
  try {
    const body = await req.json();
    const { name, price, dishId, businessId } = body;

    if (!name || !businessId) {
      return NextResponse.json({ error: "Name and businessId are required" }, { status: 400 });
    }

    const addon = await prisma.addOn.create({
      data: {
        name,
        price,
        businessId,
        ...(dishId ? { dishId } : {}),
      },
    });

    return NextResponse.json({ success: true, addon }, { status: 201 });
  } catch (err) {
    console.error("Create AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// UPDATE an addon
export async function PATCH(req, { params }) {
  try {
    const body = await req.json();
    const { name, price, dishId } = body;

    const id = parseInt(params.id);
    if (!id || !name) {
      return NextResponse.json({ error: "ID and name are required for update" }, { status: 400 });
    }

    const existing = await prisma.addOn.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json({ error: "AddOn not found" }, { status: 404 });
    }

    const updated = await prisma.addOn.update({
      where: { id },
      data: {
        name,
        price,
        ...(dishId !== undefined ? { dishId } : {}),
      },
    });

    return NextResponse.json({ success: true, addon: updated });
  } catch (err) {
    console.error("Update AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

// DELETE an addon
export async function DELETE(req, { params }) {
  try {
   const id = parseInt(params.id);
    if (!id) {
      return NextResponse.json({ error: "ID is required for delete" }, { status: 400 });
    }

    await prisma.addOn.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Delete AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
