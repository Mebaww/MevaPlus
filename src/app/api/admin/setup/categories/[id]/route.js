import { addCategorySchema } from "@/lib/schema/forms";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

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

  const body = await req.json();
  const parsed = addCategorySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }

  const { name } = parsed.data;
  const restaurantId = session.user.restaurantId;

  try {
    const category = await prisma.category.create({
      data: {
        name,
        restaurantId,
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
  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { id } = params;
  const idInt = parseInt(id, 10);
  const restaurantId = session.user.restaurantId;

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
        restaurantId,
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

  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { id } = params;
  const idInt = parseInt(id);
  const restaurantId = session.user.restaurantId;

  if (isNaN(idInt)) {
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  try {
    // Attempt a hard delete first
    await prisma.category.delete({
      where: {
        id: idInt,
        restaurantId, 
      },
    });

    return NextResponse.json(
      { success: true, message: "Category deleted permanently" },
      { status: 200 }
    );
  } catch (error) {
   
    if (error.code === 'P2003') {
      try {
        // Perform a soft delete instead
        const updatedCategory = await prisma.category.update({
          where: {
            id: idInt,
            restaurantId,
          },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });
        
        // This check is a safeguard, though an update won't error out on a not-found record
        if (!updatedCategory) {
            return NextResponse.json({ error: "Category not found or unauthorized" }, { status: 404 });
        }

        return NextResponse.json(
          { success: true, message: "Category soft-deleted due to existing items" },
          { status: 200 }
        );
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return NextResponse.json(
          { error: "Server Error", message: "Failed to perform soft delete" },
          { status: 500 }
        );
      }
    } else if (error.code === 'P2025') {
      // This error means the record to delete or update was not found
      return NextResponse.json({ error: "Category not found or unauthorized" }, { status: 404 });
    } else {
   
      console.error("Category deletion failed:", error);
      return NextResponse.json({ error: "Server Error" }, { status: 500 });
    }
  }
}
