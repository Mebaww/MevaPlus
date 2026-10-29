import type { MovementType } from "@prisma/client";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  isPlainObject,
  jsonError,
  jsonSuccess,
  requireTenant,
  toPositiveInt,
} from "@/lib/api";
import { convertBetweenUnits } from "@/lib/unitConversions";
import { INVENTORY_ROLES } from "@/lib/purchase-payloads";

const MOVEMENT_TYPES = new Set<MovementType>([
  "PURCHASE",
  "CONSUMPTION",
  "ADJUSTMENT",
  "WASTE",
  "TRANSFER",
]);

function stockStatusFor(currentStock: number, minStock: number) {
  if (currentStock <= 0) return "OUT_OF_STOCK" as const;
  if (currentStock <= minStock) return "LOW_STOCK" as const;
  return "IN_STOCK" as const;
}

export async function GET() {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  try {
    const movements = await prisma.stockMovement.findMany({
      where: { restaurantId: context.restaurantId },
      include: {
        ingredient: { include: { unit: true } },
        unit: true,
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { movementDate: "desc" },
      take: 100,
    });

    return jsonSuccess(movements);
  } catch (error) {
    console.error("Error fetching stock movements:", error);
    return jsonError("Failed to fetch stock movements", 500);
  }
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;
  const userId = Number(context.user.id);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  const ingredientId = toPositiveInt(body.ingredientId);
  const unitId = toPositiveInt(body.unitId);
  const movementType =
    typeof body.movementType === "string" ? body.movementType : "";
  const rawQuantity = Number(body.quantity);

  if (!ingredientId || !unitId) {
    return jsonError("Ingredient and unit are required", 400);
  }
  if (!MOVEMENT_TYPES.has(movementType as MovementType)) {
    return jsonError("Invalid movement type", 400);
  }
  if (!Number.isFinite(rawQuantity) || rawQuantity === 0) {
    return jsonError("Quantity must be a non-zero number", 400);
  }

  let cost: number | null = null;
  if (body.cost !== undefined && body.cost !== null && body.cost !== "") {
    cost = Number(body.cost);
    if (!Number.isFinite(cost) || cost < 0) {
      return jsonError("Cost must be a non-negative number", 400);
    }
  }

  let movementDate = new Date();
  if (body.movementDate !== undefined && body.movementDate !== "") {
    if (typeof body.movementDate !== "string") {
      return jsonError("Invalid movement date", 400);
    }
    movementDate = new Date(body.movementDate);
    if (Number.isNaN(movementDate.getTime())) {
      return jsonError("Invalid movement date", 400);
    }
  }

  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 500)
      : null;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.findFirst({
        where: { id: ingredientId, restaurantId, isDeleted: false },
        include: { unit: true },
      });
      if (!ingredient) {
        return { error: "Ingredient not found" as const, status: 404 };
      }

      const unit = await tx.unit.findFirst({
        where: { id: unitId, restaurantId, isDeleted: false },
      });
      if (!unit) {
        return { error: "Unit not found" as const, status: 404 };
      }

      const baseQuantity = convertBetweenUnits(
        rawQuantity,
        unit,
        ingredient.unit
      );
      if (baseQuantity === null) {
        return {
          error: `Unit ${unit.symbol} is not compatible with ${ingredient.unit.symbol}`,
          status: 400,
        } as const;
      }

      let delta: number;
      switch (movementType as MovementType) {
        case "PURCHASE":
          delta = Math.abs(baseQuantity);
          break;
        case "CONSUMPTION":
        case "WASTE":
        case "TRANSFER":
          delta = -Math.abs(baseQuantity);
          break;
        case "ADJUSTMENT":
          delta = baseQuantity;
          break;
        default:
          return { error: "Invalid movement type" as const, status: 400 };
      }

      const previousStock = ingredient.currentStock;
      const newStock = previousStock + delta;
      if (
        (movementType === "CONSUMPTION" ||
          movementType === "WASTE" ||
          movementType === "TRANSFER") &&
        newStock < 0
      ) {
        return { error: "Insufficient stock" as const, status: 400 };
      }

      const stockMovement = await tx.stockMovement.create({
        data: {
          ingredientId: ingredient.id,
          movementType: movementType as MovementType,
          quantity: delta,
          unitId: ingredient.unitId,
          userId,
          previousStock,
          newStock,
          cost,
          notes: notes || `Manual ${movementType.toLowerCase()}`,
          movementDate,
          restaurantId,
        },
        include: {
          ingredient: { include: { unit: true } },
          unit: true,
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      await tx.ingredient.update({
        where: { id: ingredient.id },
        data: {
          currentStock: newStock,
          stockStatus: stockStatusFor(newStock, ingredient.minStock),
        },
      });

      return { data: stockMovement };
    });

    if ("error" in result) {
      return jsonError(result.error, result.status);
    }

    return jsonSuccess(result.data, {
      status: 201,
      message: `Stock ${movementType.toLowerCase()} recorded successfully`,
    });
  } catch (error) {
    console.error("Error creating stock movement:", error);
    return jsonError("Failed to process stock movement", 500);
  }
}
