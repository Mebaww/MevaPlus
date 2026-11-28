import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import {
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
  toPositiveInt,
} from "@/lib/api";
import type {
  DeleteTeamMemberResponse,
  TeamRole,
  UpdateTeamMemberResponse,
} from "@/types/api-contracts";

const ASSIGNABLE_ROLES = new Set<TeamRole>([
  "waiter",
  "kitchen",
  "cashier",
  "manager",
]);

function isAssignableRole(value: unknown): value is TeamRole {
  return typeof value === "string" && ASSIGNABLE_ROLES.has(value as TeamRole);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid employee ID is required", 400);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const employee = await prisma.user.findFirst({
    where: { id, restaurantId: context.restaurantId, isDeleted: false },
  });
  if (!employee) return jsonError("Employee not found", 404);

  if (employee.role === "owner" && context.user.role !== "owner") {
    return jsonError("Only owners can modify owner accounts", 403);
  }
  // `session.user.id` is a string; compare numerically so self-edits are
  // actually blocked (strict string/number comparison is always false).
  if (employee.id === Number(context.user.id)) {
    return jsonError("You cannot edit yourself through team management", 403);
  }

  const data: Prisma.UserUpdateInput = {};

  if (body.name !== undefined) {
    const name = toBoundedString(body.name, { min: 2, max: 50 });
    if (!name) return jsonError("Name must be 2-50 characters", 400);
    data.name = name;
  }

  if (body.phone !== undefined) {
    const phone = toBoundedString(String(body.phone), { min: 10, max: 15 });
    if (!phone || !/^\+?[0-9]+$/.test(phone)) {
      return jsonError("Phone number is invalid", 400);
    }
    data.personalPhone = phone;
  }

  if (body.email !== undefined) {
    const email = toBoundedString(body.email, { min: 3, max: 100 })?.toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonError("Email address is invalid", 400);
    }
    data.email = email;
  }

  if (body.role !== undefined && body.role !== employee.role) {
    if (!isAssignableRole(body.role)) {
      return jsonError("Invalid or restricted role", 403);
    }
    if (context.user.role === "manager" && body.role === "manager") {
      return jsonError("Managers cannot assign manager roles", 403);
    }
    data.role = body.role;
  }

  try {
    if (typeof data.email === "string" && data.email !== employee.email) {
      const existing = await prisma.user.findUnique({
        where: { email: data.email },
        select: { id: true },
      });
      if (existing) return jsonError("A user with this email already exists", 409);
    }

    const updatedEmployee = await prisma.user.update({
      where: { id },
      data: {
        ...data,
        ...(data.role ? { sessionVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        personalPhone: true,
        role: true,
        restaurantId: true,
      },
    });

    return jsonSuccess<UpdateTeamMemberResponse>(updatedEmployee);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return jsonError("A user with this email already exists", 409);
    }
    console.error("Error updating employee:", error);
    return jsonError("Failed to update employee", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid employee ID is required", 400);

  try {
    const employeeToDelete = await prisma.user.findFirst({
      where: { id, restaurantId: context.restaurantId },
      select: { role: true, id: true },
    });

    if (!employeeToDelete) {
      return jsonError("Employee not found", 404);
    }

    // Prevent deleting owner
    if (employeeToDelete.role === "owner") {
      return jsonError("Cannot delete an owner", 403);
    }

    // Managers cannot delete managers
    if (context.user.role === "manager" && employeeToDelete.role === "manager") {
      return jsonError("Managers cannot delete other managers", 403);
    }

    // Prevent deleting self (numeric comparison: session id is a string).
    if (employeeToDelete.id === Number(context.user.id)) {
      return jsonError("You cannot delete yourself", 403);
    }

    // Check if employee has associated records (orders, shifts, etc.)
    const orderCount = await prisma.order.count({ where: { userId: id } });
    const shiftCount = await prisma.shift.count({ where: { userId: id } });

    if (orderCount > 0 || shiftCount > 0) {
      await prisma.user.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          sessionVersion: { increment: 1 },
        },
      });
      return jsonSuccess<DeleteTeamMemberResponse>(null, {
        message: "Employee deactivated and soft-deleted",
      });
    }

    // Hard delete if no relational records exist
    await prisma.$transaction(async (tx) => {
      await tx.userSettings.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    });

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<DeleteTeamMemberResponse>(null, {
      message: "Employee deleted successfully",
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2003"
    ) {
      try {
        await prisma.user.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
            sessionVersion: { increment: 1 },
          },
        });
        revalidateTag(SETUP_STATUS_TAG);
        return jsonSuccess<DeleteTeamMemberResponse>(null, {
          message: "Employee soft-deleted due to existing data",
        });
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return jsonError("Failed to perform soft delete", 500);
      }
    }
    console.error("Error deleting employee:", error);
    return jsonError("Failed to delete employee", 500);
  }
}
