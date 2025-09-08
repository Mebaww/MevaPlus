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
        tenantId: session.user.tenantId,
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
        phone: body.phone,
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

    const employeeToDelete = await prisma.user.findUnique({
      where: {
        id,
        tenantId: session.user.tenantId,
      },
    });

    if (!employeeToDelete) {
      return NextResponse.json(
        { error: "Employee not found." },
        { status: 404 }
      );
    }

    if (employeeToDelete.role === "owner") {
      return NextResponse.json(
        { error: "Cannot delete an owner." },
        { status: 403 }
      );
    }
    await prisma.userSettings.deleteMany({
      where: { userId: id },
    });
    await prisma.user.delete({
      where: { id },
    });

    return NextResponse.json(
      { message: "Employee deleted successfully." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting employee:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
