import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { isPlainObject, jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import type {
  RestaurantSettingsResponse,
  UpdateRestaurantSettingsRequest,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager"];

export async function GET() {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  try {
    let settings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId: context.restaurantId },
    });

    if (!settings) {
      settings = await prisma.restaurantSettings.create({
        data: { restaurantId: context.restaurantId },
      });
    }

    return jsonSuccess<RestaurantSettingsResponse>(settings);
  } catch (error) {
    console.error("Get restaurant settings error:", error);
    return jsonError("Failed to fetch settings", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const context = await requireTenant(["owner"]);
  if (context.error) return context.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  if (!isPlainObject(body)) {
    return jsonError("Invalid settings payload", 400);
  }

  const data: UpdateRestaurantSettingsRequest = {};

  if (body.taxRate !== undefined) {
    const taxRate = Number(body.taxRate);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      return jsonError("Tax rate must be between 0 and 100", 400);
    }
    data.taxRate = taxRate;
  }

  if (body.currencyCode !== undefined) {
    const currencyCode = String(body.currencyCode).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currencyCode)) {
      return jsonError("Currency code must be a 3-letter code", 400);
    }
    data.currencyCode = currencyCode;
  }

  for (const field of [
    "lowStockNotificationsEnabled",
    "trackIngredients",
    "waiterCanMarkVisitAsPaid",
  ] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") {
        return jsonError(`${field} must be a boolean`, 400);
      }
      data[field] = body[field];
    }
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No supported settings were provided", 400);
  }

  try {
    const updated = await prisma.restaurantSettings.upsert({
      where: { restaurantId: context.restaurantId },
      update: data,
      create: {
        restaurantId: context.restaurantId,
        ...data,
      },
    });

    return jsonSuccess<RestaurantSettingsResponse>(updated);
  } catch (error) {
    console.error("Update restaurant settings error:", error);
    return jsonError("Failed to update settings", 500);
  }
}
