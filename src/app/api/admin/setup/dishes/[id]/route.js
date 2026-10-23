import prisma from "@/lib/prisma";
import { addFoodSchema, updateFoodSchema } from "@/lib/schema/forms";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { validateCategory } from "@/lib/tenant-validation";

const ALLOWED_ROLES = ["owner", "manager"];

export async function POST(req) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = addFoodSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Validation failed", 400, {
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const categoryResult = await validateCategory(context.restaurantId, parsed.data.categoryId);
  if (categoryResult.error) return jsonError(categoryResult.error, 400);

  try {
    const food = await prisma.dish.create({
      data: {
        name: parsed.data.name,
        price: parsed.data.price,
        description: parsed.data.description,
        categoryId: categoryResult.id,
        isFasting: parsed.data.isFasting,
        available: parsed.data.isAvailable,
        image: parsed.data.imageUrl,
        restaurantId: context.restaurantId,
      },
    });

    return jsonSuccess({ food }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return jsonError("A dish with this name already exists", 409);
    }
    console.error("Create dish error:", error);
    return jsonError("Failed to create dish", 500);
  }
}

export async function PATCH(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid dish ID", 400);

  const existingDish = await prisma.dish.findFirst({
    where: { id, restaurantId: context.restaurantId },
    select: { id: true },
  });
  if (!existingDish) return jsonError("Dish not found", 404);

  let body;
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
  let categoryId;
  if (data.categoryId !== undefined) {
    const categoryResult = await validateCategory(context.restaurantId, data.categoryId);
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

    return jsonSuccess({ dish });
  } catch (error) {
    if (error?.code === "P2002") {
      return jsonError("A dish with this name already exists", 409);
    }
    console.error("Update dish error:", error);
    return jsonError("Failed to update dish", 500);
  }
}

export async function DELETE(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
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
      return jsonSuccess(null, {
        message: "Dish soft-deleted due to existing orders",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.dishAddOn.deleteMany({ where: { dishId: id } });
      await tx.dishModifierGroup.deleteMany({ where: { dishId: id } });
      await tx.dish.delete({ where: { id } });
    });

    return jsonSuccess(null, { message: "Dish deleted permanently" });
  } catch (error) {
    console.error("Delete dish error:", error);
    return jsonError("Failed to delete dish", 500);
  }
}
