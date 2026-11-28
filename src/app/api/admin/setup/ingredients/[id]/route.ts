import type { Prisma } from "@prisma/client";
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid ingredient ID is required", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  try {
    const existing = await prisma.ingredient.findFirst({
      where: { id, restaurantId, isDeleted: false },
    });
    if (!existing) return jsonError("Ingredient not found", 404);

    const data: Prisma.IngredientUpdateInput = {};

    if (body.name !== undefined) {
      const name = toBoundedString(body.name, { min: 2, max: 100 });
      if (!name) return jsonError("Name must be between 2 and 100 characters", 400);
      data.name = name;
    }

    if (body.unitId !== undefined) {
      const unitId = toPositiveInt(body.unitId);
      if (!unitId) return jsonError("Invalid unit", 400);

      const unit = await prisma.unit.findFirst({
        where: { id: unitId, restaurantId, isDeleted: false },
        select: { id: true },
      });
      if (!unit) return jsonError("Unit not found in this restaurant", 400);

      if (unitId !== existing.unitId && existing.currentStock !== 0) {
        return jsonError(
          "The unit cannot be changed while the ingredient has stock. Adjust the stock to zero first.",
          400
        );
      }
      data.unit = { connect: { id: unitId } };
    }

    if (body.description !== undefined) {
      data.description =
        body.description === null || body.description === ""
          ? null
          : toBoundedString(body.description, { min: 0, max: 500 });
      if (body.description !== null && body.description !== "" && !data.description) {
        return jsonError("Description cannot exceed 500 characters", 400);
      }
    }

    if (body.category !== undefined) {
      data.category =
        body.category === null || body.category === ""
          ? null
          : toBoundedString(body.category, { min: 0, max: 100 });
      if (body.category !== null && body.category !== "" && !data.category) {
        return jsonError("Category cannot exceed 100 characters", 400);
      }
    }

    if (body.costPerUnit !== undefined) {
      const costPerUnit = Number(body.costPerUnit);
      if (!Number.isFinite(costPerUnit) || costPerUnit < 0) {
        return jsonError("Cost per unit must be a non-negative number", 400);
      }
      data.costPerUnit = costPerUnit;
    }

    if (body.minStock !== undefined) {
      const minStock = Number(body.minStock);
      if (!Number.isFinite(minStock) || minStock < 0) {
        return jsonError("Minimum stock must be a non-negative number", 400);
      }
      data.minStock = minStock;
    }

    if (body.maxStock !== undefined) {
      if (body.maxStock === null || body.maxStock === "") {
        data.maxStock = null;
      } else {
        const maxStock = Number(body.maxStock);
        if (!Number.isFinite(maxStock) || maxStock < 0) {
          return jsonError("Maximum stock must be a non-negative number", 400);
        }
        data.maxStock = maxStock;
      }
    }

    if (body.trackExpiry !== undefined) {
      if (typeof body.trackExpiry !== "boolean") {
        return jsonError("trackExpiry must be a boolean", 400);
      }
      data.trackExpiry = body.trackExpiry;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return jsonError("isActive must be a boolean", 400);
      }
      data.isActive = body.isActive;
    }

    const ingredient = await prisma.ingredient.update({
      where: { id },
      data,
      include: { unit: true },
    });

    return jsonSuccess(ingredient);
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError(
        "An ingredient with this name already exists in this restaurant",
        409
      );
    }
    console.error("Error updating ingredient:", error);
    return jsonError("Failed to update ingredient", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid ingredient ID is required", 400);

  try {
    const existing = await prisma.ingredient.findFirst({
      where: { id, restaurantId, isDeleted: false },
      select: { id: true },
    });
    if (!existing) return jsonError("Ingredient not found", 404);

    const recipeUsage = await prisma.recipeItem.count({
      where: { ingredientId: id, isDeleted: false },
    });
    if (recipeUsage > 0) {
      return jsonError(
        "This ingredient is used in one or more recipes. Remove it from those recipes first.",
        409
      );
    }

    const ingredient = await prisma.ingredient.update({
      where: { id },
      data: { isDeleted: true, isActive: false, deletedAt: new Date() },
      select: { id: true },
    });

    return jsonSuccess(ingredient, { message: "Ingredient deleted" });
  } catch (error) {
    console.error("Error deleting ingredient:", error);
    return jsonError("Failed to delete ingredient", 500);
  }
}
