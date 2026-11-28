import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  isPlainObject,
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
  toPositiveInt,
} from "@/lib/api";
import { ADMIN_SETUP_ROLES } from "@/lib/menu-payloads";

export async function GET() {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  try {
    const ingredients = await prisma.ingredient.findMany({
      where: { restaurantId: context.restaurantId, isDeleted: false },
      include: { unit: true },
      orderBy: { name: "asc" },
    });

    return jsonSuccess(ingredients);
  } catch (error) {
    console.error("Error fetching ingredients:", error);
    return jsonError("Failed to fetch ingredients", 500);
  }
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  const name = toBoundedString(body.name, { min: 2, max: 100 });
  const unitId = toPositiveInt(body.unitId);
  if (!name || !unitId) {
    return jsonError("Name and unit are required", 400);
  }

  const costPerUnit =
    body.costPerUnit === undefined || body.costPerUnit === ""
      ? 0
      : Number(body.costPerUnit);
  const minStock =
    body.minStock === undefined || body.minStock === ""
      ? 0
      : Number(body.minStock);
  if (!Number.isFinite(costPerUnit) || costPerUnit < 0) {
    return jsonError("Cost per unit must be a non-negative number", 400);
  }
  if (!Number.isFinite(minStock) || minStock < 0) {
    return jsonError("Minimum stock must be a non-negative number", 400);
  }

  const description =
    body.description === undefined || body.description === null
      ? null
      : toBoundedString(body.description, { min: 0, max: 500 });
  const category =
    body.category === undefined || body.category === null
      ? null
      : toBoundedString(body.category, { min: 0, max: 100 });

  try {
    const unit = await prisma.unit.findFirst({
      where: { id: unitId, restaurantId, isDeleted: false },
      select: { id: true },
    });
    if (!unit) return jsonError("Unit not found in this restaurant", 400);

    const ingredient = await prisma.ingredient.create({
      data: {
        name,
        description,
        category,
        unitId,
        costPerUnit,
        minStock,
        trackExpiry: body.trackExpiry === true,
        restaurantId,
        currentStock: 0,
        stockStatus: "OUT_OF_STOCK",
      },
      include: { unit: true },
    });

    return jsonSuccess(ingredient, { status: 201 });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError(
        "An ingredient with this name already exists in this restaurant",
        409
      );
    }
    console.error("Error creating ingredient:", error);
    return jsonError("Failed to create ingredient", 500);
  }
}
