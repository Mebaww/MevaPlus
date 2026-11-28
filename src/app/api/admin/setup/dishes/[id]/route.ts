import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { updateFoodSchema } from "@/lib/schema/forms";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { validateCategory } from "@/lib/tenant-validation";
import { ADMIN_SETUP_ROLES } from "@/lib/menu-payloads";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import type {
  DeleteDishResponse,
  UpdateDishResponse,
} from "@/types/api-contracts";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid dish ID", 400);

  const existingDish = await prisma.dish.findFirst({
    where: { id, restaurantId: context.restaurantId },
    select: { id: true },
  });
  if (!existingDish) return jsonError("Dish not found", 404);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = updateFoodSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Validation failed", 400, {
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const data = parsed.data;
  let categoryId: number | null | undefined;
  if (data.categoryId !== undefined) {
    const categoryResult = await validateCategory(
      context.restaurantId,
      data.categoryId
    );
    if (categoryResult.error) return jsonError(categoryResult.error, 400);
    categoryId = categoryResult.id;
  }

  try {
    const dish = await prisma.dish.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.price !== undefined ? { price: data.price } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(categoryId !== undefined ? { categoryId } : {}),
        ...(data.isAvailable !== undefined ? { available: data.isAvailable } : {}),
        ...(data.isFasting !== undefined ? { isFasting: data.isFasting } : {}),
        ...(data.imageUrl !== undefined ? { image: data.imageUrl } : {}),
      },
    });

    return jsonSuccess<UpdateDishResponse>({ dish });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A dish with this name already exists", 409);
    }
    console.error("Update dish error:", error);
    return jsonError("Failed to update dish", 500);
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
  if (!id) return jsonError("Invalid dish ID", 400);

  const existingDish = await prisma.dish.findFirst({
    where: { id, restaurantId: context.restaurantId },
    select: { id: true },
  });
  if (!existingDish) return jsonError("Dish not found", 404);

  try {
    const orderUsage = await prisma.orderItem.count({ where: { dishId: id } });
    if (orderUsage > 0) {
      await prisma.dish.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date(), available: false },
      });
      revalidateTag(SETUP_STATUS_TAG);
      return jsonSuccess<DeleteDishResponse>(null, {
        message: "Dish soft-deleted due to existing orders",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.dishAddOn.deleteMany({ where: { dishId: id } });
      await tx.dishModifierGroup.deleteMany({ where: { dishId: id } });
      await tx.dish.delete({ where: { id } });
    });

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<DeleteDishResponse>(null, {
      message: "Dish deleted permanently",
    });
  } catch (error) {
    console.error("Delete dish error:", error);
    return jsonError("Failed to delete dish", 500);
  }
}
