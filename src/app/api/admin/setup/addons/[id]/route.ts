import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { validateDishIds, validateRecipeItems } from "@/lib/tenant-validation";
import {
  ADMIN_SETUP_ROLES,
  parseAddOnPayload,
  type AddOnPayloadInput,
} from "@/lib/menu-payloads";
import type { AddOnWriteResponse, DeleteAddOnResponse } from "@/types/api-contracts";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid ID is required", 400);

  const existing = await prisma.addOn.findFirst({
    where: { id, restaurantId: context.restaurantId },
  });
  if (!existing) return jsonError("Add-on not found", 404);

  let body: AddOnPayloadInput;
  try {
    body = (await req.json()) as AddOnPayloadInput;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseAddOnPayload(body, { partial: true });
  if (!parsed.ok) return jsonError(parsed.error, 400);

  let dishIds: number[] | undefined;
  if (Array.isArray(body.dishIds)) {
    const dishResult = await validateDishIds(context.restaurantId, body.dishIds);
    if (dishResult.error) return jsonError(dishResult.error, 400);
    dishIds = dishResult.ids;
  }

  let recipeItems:
    | Awaited<ReturnType<typeof validateRecipeItems>>["items"]
    | undefined;
  if (body.recipeItems !== undefined) {
    const recipeResult = await validateRecipeItems(
      context.restaurantId,
      body.recipeItems
    );
    if (recipeResult.error) return jsonError(recipeResult.error, 400);
    recipeItems = recipeResult.items;
  }

  try {
    const addon = await prisma.$transaction(async (tx) => {
      const updated = await tx.addOn.update({ where: { id }, data: parsed.data });

      if (Array.isArray(dishIds)) {
        await tx.dishAddOn.deleteMany({ where: { addOnId: id } });
        if (dishIds.length > 0) {
          await tx.dishAddOn.createMany({
            data: dishIds.map((dishId) => ({ dishId, addOnId: id })),
          });
        }
      }

      if (recipeItems !== undefined) {
        await tx.addOnRecipe.deleteMany({ where: { addOnId: id } });
        if (recipeItems.length > 0) {
          await tx.addOnRecipe.createMany({
            data: recipeItems.map((item) => ({
              addOnId: id,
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

      return updated;
    });

    return jsonSuccess<AddOnWriteResponse>({ addon });
  } catch (error) {
    console.error("Update AddOn error:", error);
    return jsonError("Failed to update add-on", 500);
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
  if (!id) return jsonError("Valid ID is required", 400);

  const existing = await prisma.addOn.findFirst({
    where: { id, restaurantId: context.restaurantId },
  });
  if (!existing) return jsonError("Add-on not found", 404);

  try {
    const [dishLinks, orderUsage] = await Promise.all([
      prisma.dishAddOn.count({ where: { addOnId: id } }),
      prisma.orderItemAddOn.count({ where: { addOnId: id } }),
    ]);

    if (dishLinks > 0 || orderUsage > 0) {
      await prisma.addOn.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date() },
      });
      return jsonSuccess<DeleteAddOnResponse>(null, {
        message: "Add-on soft-deleted due to existing associations",
      });
    }

    await prisma.addOn.delete({ where: { id } });
    return jsonSuccess<DeleteAddOnResponse>(null, {
      message: "Add-on deleted permanently",
    });
  } catch (error) {
    console.error("Addon deletion failed:", error);
    return jsonError("Failed to delete add-on", 500);
  }
}
