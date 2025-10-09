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

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { name, seats, shape } = await req.json();
  const tableId = parseInt(params.id)
  try {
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

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  const id = parseInt(params.id);

  try {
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
