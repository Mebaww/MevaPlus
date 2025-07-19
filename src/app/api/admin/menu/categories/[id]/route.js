import { addCategorySchema } from "@/lib/schema/forms";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = addCategorySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }

  const { name } = parsed.data;
  const businessId = session.user.businessId;

  try {
    const category = await prisma.category.create({
      data: {
        name,
        businessId,
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    console.error("Category creation failed:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PUT(req, { params }) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = params;
  const idInt = parseInt(id, 10);
  const businessId = session.user.businessId;

  if (isNaN(idInt)) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = addCategorySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }

  const { name } = parsed.data;

  try {
    const updatedCategory = await prisma.category.updateMany({
      where: {
        id: idInt,
        businessId,
      },
      data: { name },
    });

    if (updatedCategory.count === 0) {
      return NextResponse.json({ error: "Category not found or unauthorized" }, { status: 404 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("Category update failed:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = params;
  const idInt = parseInt(id, 10);
  const businessId = session.user.businessId;

  if (isNaN(idInt)) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  try {
    const deleted = await prisma.category.deleteMany({
      where: {
        id: idInt,
        businessId,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Category not found or unauthorized" }, { status: 404 });
    }

    return NextResponse.json({ message: "Category deleted" }, { status: 200 });
  } catch (err) {
    console.error("Category deletion failed:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
