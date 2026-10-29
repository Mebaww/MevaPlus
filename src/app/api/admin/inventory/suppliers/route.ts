import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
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

export async function GET() {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  try {
    const suppliers = await prisma.supplier.findMany({
      where: {
        restaurantId: context.restaurantId,
        isDeleted: false,
      },
      select: SUPPLIER_SELECT,
      orderBy: { name: "asc" },
    });

    return jsonSuccess(suppliers);
  } catch (error) {
    console.error("Error fetching suppliers:", error);
    return jsonError("Failed to fetch suppliers", 500);
  }
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  let parsed;
  try {
    parsed = parseSupplierPayload(body);
  } catch (error) {
    if (error instanceof SupplierError) {
      return jsonError(error.message, error.status);
    }
    throw error;
  }

  const { name, phone, email } = parsed;
  if (!name) {
    return jsonError("Name is required", 400);
  }

  try {
    const duplicate = await prisma.supplier.findFirst({
      where: {
        restaurantId,
        isDeleted: false,
        OR: [
          { name },
          ...(phone ? [{ phone }] : []),
          ...(email ? [{ email }] : []),
        ],
      },
      select: { name: true, phone: true, email: true },
    });

    if (duplicate) {
      if (duplicate.name === name) {
        return jsonError(`A supplier with name "${name}" already exists`, 409);
      }
      if (duplicate.phone === phone) {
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

    const supplier = await prisma.supplier.create({
      data: {
        name,
        contactPerson: parsed.contactPerson ?? null,
        phone,
        email: email ?? null,
        address: parsed.address ?? null,
        type: parsed.type ?? null,
        restaurantId,
        isActive: true,
      },
      select: SUPPLIER_SELECT,
    });

    return jsonSuccess(supplier, {
      status: 201,
      message: "Supplier created successfully",
    });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError(
        "A supplier with this unique identifier already exists",
        409
      );
    }
    console.error("Error creating supplier:", error);
    return jsonError("Failed to create supplier", 500);
  }
}
