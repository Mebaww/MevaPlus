import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
// Import Prisma-specific error types for more granular error handling
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const { name, seats, shape } = await req.json();

  const allowedRoles = ["owner", "manager"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const table = await prisma.table.create({
    data: {
      name,
      seats,
      shape,
      restaurantId: session.user.restaurantId,
    },
  });

  return Response.json(table);
}

export async function PUT(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id: rawId } = await params;
  const tableId = parseInt(rawId, 10);
  const restaurantId = session.user.restaurantId;

  if (!tableId || isNaN(tableId)) {
    return NextResponse.json({ error: "Invalid table ID" }, { status: 400 });
  }

  const { name, seats, shape } = await req.json();

  try {
    const existing = await prisma.table.findFirst({
      where: { id: tableId, restaurantId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const updated = await prisma.table.update({
      where: { id: tableId },
      data: { name, seats: Number(seats), shape },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);
  const restaurantId = session.user.restaurantId;

  if (!id || isNaN(id)) {
    return NextResponse.json({ error: "Invalid table ID" }, { status: 400 });
  }

  try {
    const existing = await prisma.table.findFirst({
      where: { id, restaurantId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    // Attempt to hard delete the table first
    await prisma.table.delete({
      where: { id },
    });

    return NextResponse.json(
      { success: true, message: "Table deleted permanently" },
      { status: 200 }
    );
  } catch (error) {
    // Check if the error is a foreign key constraint violation (P2003)
    if (error.code === 'P2003') {
      // If it fails, perform a soft delete instead
      try {
        await prisma.table.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });
        return NextResponse.json(
          { success: true, message: "Table soft-deleted due to existing reservations" },
          { status: 200 }
        );
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return NextResponse.json(
          { error: "Server Error", message: "Failed to perform soft delete" },
          { status: 500 }
        );
      }
    }

    // Handle other types of errors
    console.error(error);
    return NextResponse.json(
      { error: "Server Error", message: error.message },
      { status: 500 }
    );
  }
}
