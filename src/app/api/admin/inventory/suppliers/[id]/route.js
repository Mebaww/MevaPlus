import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return NextResponse.json("Unauthorized", { status: 403 });
  }

  const { id } = params;

  try {
    const body = await req.json();
    const {
      name,
      contactPerson = null,
      phone,
      email = null,
      address = null,
      type = null,
    } = body;

    const updatedSupplier = await prisma.supplier.updateMany({
      where: { id: parseInt(id), restaurantId },
      data: { name, contactPerson, phone, email, address, type },
    });

    return NextResponse.json({
      success: true,
      data: updatedSupplier,
    });
  } catch (error) {
    console.error("Error updating supplier:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update supplier",
        message: error.message,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return NextResponse.json("Unauthorized", { status: 403 });
  }

  const { id } = params;

  try {
    const deletedSupplier = await prisma.supplier.updateMany({
      where: { id: parseInt(id), restaurantId },
      data: { isDeleted: true },
    });

    return NextResponse.json({
      success: true,
      data: deletedSupplier,
    });
  } catch (error) {
    console.error("Error deleting supplier:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete supplier",
        message: error.message,
      },
      { status: 500 }
    );
  }
}
