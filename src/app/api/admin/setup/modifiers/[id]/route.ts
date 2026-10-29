import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { validateDishIds, validateRecipeItems } from "@/lib/tenant-validation";
import {
  ADMIN_SETUP_ROLES,
  parseModifierGroupPayload,
  type ModifierGroupPayloadInput,
} from "@/lib/menu-payloads";
import type {
  DeleteModifierGroupResponse,
  ModifierGroupWriteResponse,
} from "@/types/api-contracts";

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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid ID", 400);

  const existingGroup = await prisma.modifierGroup.findFirst({
    where: { id, restaurantId: context.restaurantId },
  });
  if (!existingGroup) return jsonError("Modifier group not found", 404);

  let body: ModifierGroupPayloadInput;
  try {
    body = (await req.json()) as ModifierGroupPayloadInput;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseModifierGroupPayload(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  let dishIds: number[] | undefined;
  if (Array.isArray(body.dishIds)) {
    const dishResult = await validateDishIds(context.restaurantId, body.dishIds);
    if (dishResult.error) return jsonError(dishResult.error, 400);
    dishIds = dishResult.ids;
  }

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
      const existingOptions = await tx.modifierOption.findMany({
        where: { modifierGroupId: id },
        select: { id: true },
      });
      const existingOptionIds = new Set(existingOptions.map((option) => option.id));

      for (const option of parsed.options) {
        if (option.id && !existingOptionIds.has(option.id)) {
          throw new Error("INVALID_OPTION");
        }
      }

      await tx.modifierGroup.update({ where: { id }, data: parsed.group });

      const incomingOptionIds = new Set(
        parsed.options.filter((option) => option.id).map((option) => option.id!)
      );
      const removedOptionIds = [...existingOptionIds].filter(
        (optionId) => !incomingOptionIds.has(optionId)
      );

      if (removedOptionIds.length > 0) {
        await tx.modifierOption.updateMany({
          where: { id: { in: removedOptionIds } },
          data: { isDeleted: true, deletedAt: new Date() },
        });
        await tx.modifierOptionRecipe.updateMany({
          where: { modifierOptionId: { in: removedOptionIds } },
          data: { isDeleted: true, deletedAt: new Date() },
        });
      }

      for (const [index, option] of parsed.options.entries()) {
        const optionId = option.id
          ? (
              await tx.modifierOption.update({
                where: { id: option.id },
                data: { name: option.name, price: option.price },
                select: { id: true },
              })
            ).id
          : (
              await tx.modifierOption.create({
                data: {
                  name: option.name,
                  price: option.price,
                  modifierGroupId: id,
                },
                select: { id: true },
              })
            ).id;

        const recipes = optionRecipes[index] ?? [];
        await tx.modifierOptionRecipe.deleteMany({
          where: { modifierOptionId: optionId },
        });
        if (recipes.length > 0) {
          await tx.modifierOptionRecipe.createMany({
            data: recipes.map((item) => ({
              modifierOptionId: optionId,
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

      if (Array.isArray(dishIds)) {
        await tx.dishModifierGroup.deleteMany({ where: { modifierGroupId: id } });
        if (dishIds.length > 0) {
          await tx.dishModifierGroup.createMany({
            data: dishIds.map((dishId) => ({ dishId, modifierGroupId: id })),
          });
        }
      }

      const updated = await tx.modifierGroup.findUnique({
        where: { id },
        include: MODIFIER_GROUP_INCLUDE,
      });
      if (!updated) throw new Error("MODIFIER_GROUP_MISSING");
      return updated;
    });

    return jsonSuccess<ModifierGroupWriteResponse>({ modifierGroup });
  } catch (error) {
    const err = error as { message?: string };
    if (err?.message === "INVALID_OPTION") {
      return jsonError("A modifier option does not belong to this group", 400);
    }
    console.error("Update modifierGroup error:", error);
    return jsonError("Failed to update modifier group", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid ID", 400);

  const existingGroup = await prisma.modifierGroup.findFirst({
    where: { id, restaurantId: context.restaurantId },
  });
  if (!existingGroup) return jsonError("Modifier group not found", 404);

  try {
    const [dishLinks, orderUsage] = await Promise.all([
      prisma.dishModifierGroup.count({ where: { modifierGroupId: id } }),
      prisma.orderItemModifierOption.count({ where: { modifierGroupId: id } }),
    ]);

    if (dishLinks > 0 || orderUsage > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.modifierGroup.update({
          where: { id },
          data: { isDeleted: true, deletedAt: new Date() },
        });
        await tx.modifierOption.updateMany({
          where: { modifierGroupId: id },
          data: { isDeleted: true, deletedAt: new Date() },
        });
      });

      return jsonSuccess<DeleteModifierGroupResponse>(null, {
        message: "Modifier group and its options soft-deleted due to existing associations",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.modifierOption.deleteMany({ where: { modifierGroupId: id } });
      await tx.modifierGroup.delete({ where: { id } });
    });

    return jsonSuccess<DeleteModifierGroupResponse>(null, {
      message: "Modifier group and its options deleted permanently",
    });
  } catch (error) {
    console.error("Delete modifierGroup error:", error);
    return jsonError("Failed to delete modifier group", 500);
  }
}
