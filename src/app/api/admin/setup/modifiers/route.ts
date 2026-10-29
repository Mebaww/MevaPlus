import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { validateDishIds, validateRecipeItems } from "@/lib/tenant-validation";
import {
  ADMIN_SETUP_ROLES,
  parseModifierGroupPayload,
  type ModifierGroupPayloadInput,
} from "@/lib/menu-payloads";
import type { ModifierGroupWriteResponse } from "@/types/api-contracts";

const MODIFIER_GROUP_INCLUDE = {
  options: {
    where: { isDeleted: false },
    include: {
      ModifierOptionRecipe: {
        where: { isDeleted: false },
        include: {
          ingredient: { include: { unit: true } },
          unit: true,
        },
      },
    },
  },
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

  const optionRecipes: Array<
    Awaited<ReturnType<typeof validateRecipeItems>>["items"]
  > = [];
  for (const option of parsed.options) {
    const result = await validateRecipeItems(
      context.restaurantId,
      option.recipeItems
    );
    if (result.error) return jsonError(result.error, 400);
    optionRecipes.push(result.items);
  }

  try {
    const modifierGroup = await prisma.$transaction(async (tx) => {
      const group = await tx.modifierGroup.create({
        data: { ...parsed.group, restaurantId: context.restaurantId },
      });

      for (const [index, option] of parsed.options.entries()) {
        const createdOption = await tx.modifierOption.create({
          data: {
            name: option.name,
            price: option.price,
            modifierGroupId: group.id,
          },
        });

        const recipes = optionRecipes[index];
        if (recipes && recipes.length > 0) {
          await tx.modifierOptionRecipe.createMany({
            data: recipes.map((item) => ({
              modifierOptionId: createdOption.id,
              ingredientId: item.ingredientId,
              quantity: item.quantity,
              unitId: item.unitId,
              isOptional: item.isOptional ?? false,
              notes: item.notes ?? null,
              wasteFactor: item.wasteFactor ?? 0,
            })),
          });
        }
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
