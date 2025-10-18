import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

// PATCH — update unit
export async function PATCH(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
        const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }


    const { id } = params;
    const body = await req.json();

    const updatedUnit = await prisma.unit.update({
      where: { id: Number(id) },
      data: {
        name: body.name,
        symbol: body.symbol,
        unitType: body.unitType,
      },
    });

    return NextResponse.json(updatedUnit);
  } catch (error) {
    console.error("Error updating unit:", error);
    return new NextResponse("Error updating unit", { status: 500 });
  }
}

// DELETE — soft delete unit
export async function DELETE(req, { params }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return new NextResponse("Unauthorized", { status: 401 });

    const { id } = params;

    // Soft delete (set isDeleted=true)
    const deletedUnit = await prisma.unit.update({
      where: { id: Number(id) },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    });

    return NextResponse.json(deletedUnit);
  } catch (error) {
    console.error("Error deleting unit:", error);
    return new NextResponse("Error deleting unit", { status: 500 });
  }
}
