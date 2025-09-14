import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);

  const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!session || session.user.role !== "owner") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, price, dishId, restaurantId } = body;

    if (!name || !restaurantId) {
      return NextResponse.json(
        { error: "Name and restaurantId are required" },
        { status: 400 }
      );
    }

    const addon = await prisma.addOn.create({
      data: {
        name,
        price,
        restaurantId,
        ...(dishId ? { dishId } : {}),
      },
    });

    return NextResponse.json({ success: true, addon }, { status: 201 });
  } catch (err) {
    console.error("Create AddOn error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);

  const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    const { name, price, dishId } = body;

    const id = parseInt(params.id);
    if (!id || !name) {
      return NextResponse.json(
        { error: "ID and name are required for update" },
        { status: 400 }
      );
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

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);

  const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id  = parseInt(params.id);

  const restaurantId = session?.user?.restaurantId;

  try {
    // Attempt a hard delete first
    await prisma.addOn.delete({
      where: {
        id,
        restaurantId, 
      },
    });

    return NextResponse.json(
      { success: true, message: "Addon deleted permanently" },
      { status: 200 }
    );
  } catch (error) {
    // If the hard delete fails due to a foreign key constraint
    if (error.code === "P2003") {
      try {
        // Perform a soft delete instead
        const updatedAddon = await prisma.addOn.update({
          where: {
          id,
            restaurantId, // Crucial for security
          },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });

    
        if (!updatedAddon) {
          return NextResponse.json(
            { error: "Addon not found or unauthorized" },
            { status: 404 }
          );
        }

        return NextResponse.json(
          {
            success: true,
            message: "Addon soft-deleted due to existing items",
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
      // This error means the record to delete or update was not found
      return NextResponse.json(
        { error: "Addon not found or unauthorized" },
        { status: 404 }
      );
    } else {
      // Handle other, unexpected errors
      console.error("Addon deletion failed:", error);
      return NextResponse.json({ error: "Server Error" }, { status: 500 });
    }
  }
}
