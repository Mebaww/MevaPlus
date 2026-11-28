import { NextRequest } from "next/server";
import { NextResponse } from "next/server";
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

export async function GET() {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  try {
    const units = await prisma.unit.findMany({
      where: { restaurantId: context.restaurantId, isDeleted: false },
      orderBy: [
        { unitType: "asc" },
        { isDefault: "desc" },
        { priority: "asc" },
        { name: "asc" },
      ],
    });

    return NextResponse.json({ success: true, units });
  } catch (error) {
    console.error("Error fetching units:", error);
    return jsonError("Failed to fetch units", 500);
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
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  const name = toBoundedString(body.name, { min: 1, max: 50 });
  const symbol = toBoundedString(body.symbol, { min: 1, max: 20 });
  const unitType = readUnitType(body.unitType);
  if (!name || !symbol || !unitType) {
    return jsonError("Name, symbol and a valid unit type are required", 400);
  }

  const isBaseUnit = body.isBaseUnit === true;
  const isDefault = body.isDefault === true;

  let baseUnitId: number | null = null;
  let conversionFactor: number | null = null;

  try {
    if (isBaseUnit) {
      const existingBase = await prisma.unit.findFirst({
        where: {
          restaurantId,
          unitType,
          isBaseUnit: true,
          isDeleted: false,
        },
        select: { name: true },
      });
      if (existingBase) {
        return jsonError(
          `A base unit already exists for ${unitType}: ${existingBase.name}`,
          400
        );
      }
    } else {
      if (
        body.baseUnitId !== undefined &&
        body.baseUnitId !== null &&
        body.baseUnitId !== ""
      ) {
        baseUnitId = toPositiveInt(body.baseUnitId);
        if (!baseUnitId) return jsonError("Invalid base unit", 400);

        const baseUnit = await prisma.unit.findFirst({
          where: {
            id: baseUnitId,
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
      } else {
        const defaultBase = await prisma.unit.findFirst({
          where: { restaurantId, unitType, isBaseUnit: true, isDeleted: false },
          select: { id: true },
        });
        if (!defaultBase) {
          return jsonError(
            `No base unit found for ${unitType}. Please create a base unit first.`,
            400
          );
        }
        baseUnitId = defaultBase.id;
      }

      const parsedFactor = Number(body.conversionFactor);
      if (!Number.isFinite(parsedFactor) || parsedFactor <= 0) {
        return jsonError(
          "Derived units require a conversion factor greater than zero",
          400
        );
      }
      conversionFactor = parsedFactor;
    }

    const priorityValue = Number(body.priority ?? 0);
    if (!Number.isInteger(priorityValue)) {
      return jsonError("Priority must be a whole number", 400);
    }

    const unit = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.unit.updateMany({
          where: { restaurantId, unitType, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.unit.create({
        data: {
          name,
          symbol,
          unitType,
          restaurantId,
          isBaseUnit,
          baseUnitId,
          conversionFactor,
          priority: priorityValue,
          isDefault,
        },
      });
    });

    return jsonSuccess(unit, { status: 201, message: "Unit created" });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError(
        "A unit with this name or symbol already exists in this restaurant",
        409
      );
    }
    console.error("Error creating unit:", error);
    return jsonError("Failed to create unit", 500);
  }
}
