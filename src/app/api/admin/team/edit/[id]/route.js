import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const id = parseInt(params.id);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Employee ID is required." }, { status: 400 });
  }

  const body = await req.json();

  // Find employee within same restaurant
  const employee = await prisma.user.findFirst({
    where: { id, restaurantId: session.user.restaurantId },
  });

  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  // Prevent editing owner role unless user is owner
  if (employee.role === "owner" && body.role && body.role !== "owner") {
    return NextResponse.json({ error: "Cannot change role of an owner." }, { status: 403 });
  }

  // Prevent a manager from assigning manager role
  if (session.user.role === "manager" && body.role === "manager") {
    return NextResponse.json({ error: "Managers cannot assign manager role." }, { status: 403 });
  }

  // Prevent user from editing themselves
  if (employee.id === session.user.id) {
    return NextResponse.json({ error: "You cannot edit yourself." }, { status: 403 });
  }

  try {
    const updatedEmployee = await prisma.user.update({
      where: { id },
      data: {
        name: body.name,
        personalPhone: body.phone,
        email: body.email,
        role: body.role,
      },
    });

    return NextResponse.json(updatedEmployee, { status: 200 });
  } catch (error) {
    console.error("Error updating employee:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const id = parseInt(params.id);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Employee ID is required." }, { status: 400 });
  }

  try {
    const employeeToDelete = await prisma.user.findFirst({
      where: { id, restaurantId: session.user.restaurantId },
      select: { role: true, id: true },
    });

    if (!employeeToDelete) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    // Prevent deleting owner
    if (employeeToDelete.role === "owner") {
      return NextResponse.json({ error: "Cannot delete an owner." }, { status: 403 });
    }

    // Prevent deleting self
    if (employeeToDelete.id === session.user.id) {
      return NextResponse.json({ error: "You cannot delete yourself." }, { status: 403 });
    }

    // Attempt hard delete within transaction
    await prisma.$transaction(async (tx) => {
      await tx.userSettings.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    });

    return NextResponse.json({ message: "Employee deleted successfully." }, { status: 200 });
  } catch (error) {
    if (error.code === "P2003") {
      // Soft delete if foreign key constraints exist
      try {
        await prisma.user.update({
          where: { id },
          data: { isDeleted: true, deletedAt: new Date() },
        });
        return NextResponse.json({ message: "Employee soft-deleted due to existing data." }, { status: 200 });
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return NextResponse.json({ error: "Failed to perform soft delete" }, { status: 500 });
      }
    } else if (error.code === "P2025") {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    } else {
      console.error("Error deleting employee:", error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
}
