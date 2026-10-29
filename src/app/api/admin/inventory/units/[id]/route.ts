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
import { INVENTORY_ROLES } from "@/lib/purchase-payloads";
import { readUnitType } from "@/lib/unit-payloads";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid unit ID is required", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  try {
    const existing = await prisma.unit.findFirst({
      where: { id, restaurantId, isDeleted: false },
    });
    if (!existing) return jsonError("Unit not found", 404);

    const name =
      body.name === undefined
        ? existing.name
        : toBoundedString(body.name, { min: 1, max: 50 });
    const symbol =
      body.symbol === undefined
        ? existing.symbol
        : toBoundedString(body.symbol, { min: 1, max: 20 });
    const unitType =
      body.unitType === undefined
        ? existing.unitType
        : readUnitType(body.unitType);

    if (!name) return jsonError("Invalid unit name", 400);
    if (!symbol) return jsonError("Invalid unit symbol", 400);
    if (!unitType) return jsonError("Invalid unit type", 400);

    const isBaseUnit =
      body.isBaseUnit === undefined
        ? existing.isBaseUnit
        : body.isBaseUnit === true;

    if (unitType !== existing.unitType) {
      const usage =
        (await prisma.ingredient.count({
          where: { unitId: id, restaurantId, isDeleted: false },
        })) +
        (await prisma.recipeItem.count({
          where: { unitId: id, isDeleted: false },
        }));

      if (usage > 0) {
        return jsonError(
          "This unit is in use. Change the dependent ingredients and recipes before changing its type.",
          400
        );
      }
    }

    let baseUnitId: number | null = null;
    let conversionFactor: number | null = null;

    if (isBaseUnit) {
      const otherBase = await prisma.unit.findFirst({
        where: {
          restaurantId,
          unitType,
          isBaseUnit: true,
          isDeleted: false,
          id: { not: id },
        },
        select: { name: true },
      });
      if (otherBase) {
        return jsonError(
          `A base unit already exists for ${unitType}: ${otherBase.name}`,
          400
        );
      }
    } else {
      const requestedBaseId =
        body.baseUnitId === undefined
          ? null
          : toPositiveInt(body.baseUnitId);

      if (body.baseUnitId && !requestedBaseId) {
        return jsonError("Invalid base unit", 400);
      }

      const candidateBaseId =
        requestedBaseId ??
        (existing.baseUnitId && unitType === existing.unitType
          ? existing.baseUnitId
          : null);

      if (candidateBaseId) {
        const baseUnit = await prisma.unit.findFirst({
          where: {
            id: candidateBaseId,
            restaurantId,
            unitType,
            isBaseUnit: true,
            isDeleted: false,
          },
          select: { id: true },
        });
        if (!baseUnit) {
          return jsonError(
            "The selected base unit does not belong to this unit type",
            400
          );
        }
        baseUnitId = baseUnit.id;
      } else {
        const baseUnit = await prisma.unit.findFirst({
          where: { restaurantId, unitType, isBaseUnit: true, isDeleted: false },
          select: { id: true },
        });
        if (!baseUnit) {
          return jsonError(`No base unit found for ${unitType}`, 400);
        }
        baseUnitId = baseUnit.id;
      }

      const parsedFactor =
        body.conversionFactor === undefined
          ? existing.conversionFactor
          : Number(body.conversionFactor);
      if (!parsedFactor || !Number.isFinite(parsedFactor) || parsedFactor <= 0) {
        return jsonError(
          "Derived units require a conversion factor greater than zero",
          400
        );
      }
      conversionFactor = parsedFactor;
    }

    const priorityValue =
      body.priority === undefined ? existing.priority : Number(body.priority);
    if (!Number.isInteger(priorityValue)) {
      return jsonError("Priority must be a whole number", 400);
    }

    const isDefault =
      body.isDefault === undefined
        ? existing.isDefault
        : body.isDefault === true;

    const unit = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.unit.updateMany({
          where: {
            restaurantId,
            unitType,
            isDefault: true,
            id: { not: id },
          },
          data: { isDefault: false },
        });
      }

      return tx.unit.update({
        where: { id },
        data: {
          name,
          symbol,
          unitType,
          isBaseUnit,
          baseUnitId,
          conversionFactor,
          priority: priorityValue,
          isDefault,
        },
      });
    });

    return jsonSuccess(unit, { message: "Unit updated" });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError(
        "A unit with this name or symbol already exists in this restaurant",
        409
      );
    }
    console.error("Error updating unit:", error);
    return jsonError("Failed to update unit", 500);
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
  if (!id) return jsonError("Valid unit ID is required", 400);

  try {
    const existing = await prisma.unit.findFirst({
      where: { id, restaurantId: context.restaurantId, isDeleted: false },
      select: { id: true, isBaseUnit: true },
    });
    if (!existing) return jsonError("Unit not found", 404);

    if (existing.isBaseUnit) {
      return jsonError(
        "Base units cannot be deleted. Create another base unit for this type first.",
        400
      );
    }

    const inUse = await prisma.ingredient.count({
      where: { unitId: id, restaurantId: context.restaurantId, isDeleted: false },
    });
    if (inUse > 0) {
      return jsonError(
        "This unit is used by one or more ingredients and cannot be deleted.",
        400
      );
    }

    const unit = await prisma.unit.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), isDefault: false },
      select: { id: true },
    });

    return jsonSuccess(unit, { message: "Unit deleted" });
  } catch (error) {
    console.error("Error deleting unit:", error);
    return jsonError("Failed to delete unit", 500);
  }
}
