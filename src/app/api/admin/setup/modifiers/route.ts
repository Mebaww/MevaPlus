import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { validateDishIds } from "@/lib/tenant-validation";
import {
  ADMIN_SETUP_ROLES,
  parseModifierGroupPayload,
  type ModifierGroupPayloadInput,
} from "@/lib/menu-payloads";
import type { ModifierGroupWriteResponse } from "@/types/api-contracts";

const MODIFIER_GROUP_INCLUDE = {
  options: { where: { isDeleted: false } },
  dishes: { include: { dish: true } },
} as const;

export async function POST(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  let body: ModifierGroupPayloadInput;
  try {
    body = (await req.json()) as ModifierGroupPayloadInput;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseModifierGroupPayload(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const dishResult = await validateDishIds(context.restaurantId, body.dishIds ?? []);
  if (dishResult.error) return jsonError(dishResult.error, 400);
  const validatedDishIds = dishResult.ids ?? [];

  try {
    const modifierGroup = await prisma.$transaction(async (tx) => {
      const group = await tx.modifierGroup.create({
        data: { ...parsed.group, restaurantId: context.restaurantId },
      });

      if (parsed.options.length > 0) {
        await tx.modifierOption.createMany({
          data: parsed.options.map((option) => ({
            name: option.name,
            price: option.price,
            modifierGroupId: group.id,
          })),
        });
      }

      if (validatedDishIds.length > 0) {
        await tx.dishModifierGroup.createMany({
          data: validatedDishIds.map((dishId) => ({
            dishId,
            modifierGroupId: group.id,
          })),
        });
      }

      const created = await tx.modifierGroup.findUnique({
        where: { id: group.id },
        include: MODIFIER_GROUP_INCLUDE,
      });
      if (!created) throw new Error("MODIFIER_GROUP_MISSING");
      return created;
    });

    return jsonSuccess<ModifierGroupWriteResponse>({ modifierGroup }, { status: 201 });
  } catch (error) {
    console.error("Create modifierGroup error:", error);
    return jsonError("Failed to create modifier group", 500);
  }
}
