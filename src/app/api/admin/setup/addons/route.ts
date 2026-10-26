import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { validateDishIds } from "@/lib/tenant-validation";
import {
  ADMIN_SETUP_ROLES,
  parseAddOnPayload,
  type AddOnPayloadInput,
} from "@/lib/menu-payloads";
import type { AddOnWriteResponse } from "@/types/api-contracts";

export async function POST(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  let body: AddOnPayloadInput;
  try {
    body = (await req.json()) as AddOnPayloadInput;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseAddOnPayload(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const { name, price } = parsed.data;
  if (name === undefined || price === undefined) {
    return jsonError("Name and price are required", 400);
  }

  const dishResult = await validateDishIds(context.restaurantId, body.dishIds ?? []);
  if (dishResult.error) return jsonError(dishResult.error, 400);
  const validatedDishIds = dishResult.ids ?? [];

  try {
    const addon = await prisma.$transaction(async (tx) => {
      const newAddon = await tx.addOn.create({
        data: {
          name,
          price,
          restaurantId: context.restaurantId,
        },
      });

      if (validatedDishIds.length > 0) {
        await tx.dishAddOn.createMany({
          data: validatedDishIds.map((dishId) => ({ dishId, addOnId: newAddon.id })),
        });
      }

      return newAddon;
    });

    return jsonSuccess<AddOnWriteResponse>({ addon }, { status: 201 });
  } catch (error) {
    console.error("Create AddOn error:", error);
    return jsonError("Failed to create add-on", 500);
  }
}
