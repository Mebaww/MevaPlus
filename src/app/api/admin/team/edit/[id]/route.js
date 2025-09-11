import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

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
    const id = parseInt(params.id);
    if (!id) {
      return NextResponse.json(
        { error: "Employee ID is required." },
        { status: 400 }
      );
    }

    const body = await req.json();

    // Ensure the employee belongs to the same tenant
    const employee = await prisma.user.findUnique({
      where: {
        id,
        restaurantId: session.user.restaurantId,
      },
    });

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found." },
        { status: 404 }
      );
    }

    if (employee.role === "owner" && body.role && body.role !== "owner") {
      // Prevent downgrading owner
      return NextResponse.json(
        { error: "Cannot change role of an owner." },
        { status: 403 }
      );
    }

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
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner"];

  // Authorization and role checks
  if (!session || !allowedRoles.includes(session.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const id = parseInt(params.id);

  if (isNaN(id)) {
    return NextResponse.json(
      { error: "Employee ID is required." },
      { status: 400 }
    );
  }

  try {
    const employeeToDelete = await prisma.user.findUnique({
      where: {
        id,
        restaurantId: session.user.restaurantId,
      },
      select: { role: true }, // Select only the role for efficiency
    });

    if (!employeeToDelete) {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    if (employeeToDelete.role === "owner") {
      return NextResponse.json({ error: "Cannot delete an owner." }, { status: 403 });
    }

    // Attempt a hard delete within a transaction
    await prisma.$transaction(async (tx) => {
      // First, delete associated settings
      await tx.userSettings.deleteMany({
        where: { userId: id },
      });
      // Then, delete the user
      await tx.user.delete({
        where: { id },
      });
    });

    return NextResponse.json({ message: "Employee deleted successfully." }, { status: 200 });
  } catch (error) {
    // Check for a specific Prisma error code for foreign key constraints
    if (error.code === "P2003") {
      try {
        // Perform a soft delete instead
        await prisma.user.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });
        return NextResponse.json(
          { message: "Employee soft-deleted due to existing data." },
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
      // Handle "not found" error for a clearer response
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    } else {
      // Handle other unexpected errors
      console.error("Error deleting employee:", error);
      return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
  }
}