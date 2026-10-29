import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { INVENTORY_ROLES } from "@/lib/purchase-payloads";
import {
  SupplierError,
  parseSupplierPayload,
} from "@/lib/supplier-payloads";

const SUPPLIER_SELECT = {
  id: true,
  name: true,
  contactPerson: true,
  phone: true,
  email: true,
  address: true,
  type: true,
  isActive: true,
} as const;

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid supplier ID is required", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  let parsed;
  try {
    parsed = parseSupplierPayload(body, { partial: true });
  } catch (error) {
    if (error instanceof SupplierError) {
      return jsonError(error.message, error.status);
    }
    throw error;
  }

  try {
    const existing = await prisma.supplier.findFirst({
      where: { id, restaurantId: context.restaurantId, isDeleted: false },
      select: { id: true },
    });
    if (!existing) return jsonError("Supplier not found", 404);

    if (parsed.name || parsed.phone || parsed.email) {
      const duplicate = await prisma.supplier.findFirst({
        where: {
          restaurantId: context.restaurantId,
          isDeleted: false,
          id: { not: id },
          OR: [
            ...(parsed.name ? [{ name: parsed.name }] : []),
            ...(parsed.phone ? [{ phone: parsed.phone }] : []),
            ...(parsed.email ? [{ email: parsed.email }] : []),
          ],
        },
        select: { name: true, phone: true, email: true },
      });

      if (duplicate) {
        if (parsed.name && duplicate.name === parsed.name) {
          return jsonError(
            `A supplier with name "${parsed.name}" already exists`,
            409
          );
        }
        if (parsed.phone && duplicate.phone === parsed.phone) {
          return jsonError(
            "This phone number is already associated with another supplier",
            409
          );
        }
        return jsonError(
          "This email is already associated with another supplier",
          409
        );
      }
    }

    const supplier = await prisma.supplier.update({
      where: { id },
      data: parsed,
      select: SUPPLIER_SELECT,
    });

    return jsonSuccess(supplier, { message: "Supplier updated successfully" });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError(
        "A supplier with this unique identifier already exists",
        409
      );
    }
    console.error("Error updating supplier:", error);
    return jsonError("Failed to update supplier", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid supplier ID is required", 400);

  try {
    const existing = await prisma.supplier.findFirst({
      where: { id, restaurantId: context.restaurantId, isDeleted: false },
      select: { id: true },
    });
    if (!existing) return jsonError("Supplier not found", 404);

    const supplier = await prisma.supplier.update({
      where: { id },
      data: { isDeleted: true, isActive: false, deletedAt: new Date() },
      select: { id: true },
    });

    return jsonSuccess(supplier, { message: "Supplier deleted successfully" });
  } catch (error) {
    console.error("Error deleting supplier:", error);
    return jsonError("Failed to delete supplier", 500);
  }
}
