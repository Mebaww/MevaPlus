import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toBoundedString, toPositiveInt } from "@/lib/api";
import { fromCents, hasAtMostTwoDecimals, toCents } from "@/lib/money";
import { validateDishIds } from "@/lib/tenant-validation";

const ALLOWED_ROLES = ["owner", "manager"];

function parseAddOnPayload(body, { partial = false } = {}) {
  const data = {};

  if (body.name !== undefined || !partial) {
    const name = toBoundedString(body.name, { min: 1, max: 100 });
    if (!name) return { error: "Name is required and cannot exceed 100 characters" };
    data.name = name;
  }

  if (body.price !== undefined || !partial) {
    const priceCents = toCents(body.price);
    if (
      priceCents === null ||
      priceCents < 0 ||
      priceCents > 1_000_000_000 ||
      !hasAtMostTwoDecimals(body.price)
    ) {
      return { error: "Price must be a non-negative amount with at most 2 decimals" };
    }
    data.price = fromCents(priceCents);
  }

  return { data };
}

export async function POST(req) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseAddOnPayload(body);
  if (parsed.error) return jsonError(parsed.error, 400);

  const dishResult = await validateDishIds(context.restaurantId, body.dishIds ?? []);
  if (dishResult.error) return jsonError(dishResult.error, 400);

  try {
    const addon = await prisma.$transaction(async (tx) => {
      const newAddon = await tx.addOn.create({
        data: { ...parsed.data, restaurantId: context.restaurantId },
      });

      if (dishResult.ids.length > 0) {
        await tx.dishAddOn.createMany({
          data: dishResult.ids.map((dishId) => ({ dishId, addOnId: newAddon.id })),
        });
      }

      return newAddon;
    });

    return jsonSuccess({ addon }, { status: 201 });
  } catch (error) {
    console.error("Create AddOn error:", error);
    return jsonError("Failed to create add-on", 500);
  }
}

export async function PATCH(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid ID is required", 400);

  const existing = await prisma.addOn.findFirst({
    where: { id, restaurantId: context.restaurantId },
  });
  if (!existing) return jsonError("Add-on not found", 404);

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseAddOnPayload(body, { partial: true });
  if (parsed.error) return jsonError(parsed.error, 400);

  let dishIds;
  if (Array.isArray(body.dishIds)) {
    const dishResult = await validateDishIds(context.restaurantId, body.dishIds);
    if (dishResult.error) return jsonError(dishResult.error, 400);
    dishIds = dishResult.ids;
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

      return updated;
    });

    return jsonSuccess({ addon });
  } catch (error) {
    console.error("Update AddOn error:", error);
    return jsonError("Failed to update add-on", 500);
  }
}

export async function DELETE(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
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
      return jsonSuccess(null, {
        message: "Add-on soft-deleted due to existing associations",
      });
    }

    await prisma.addOn.delete({ where: { id } });
    return jsonSuccess(null, { message: "Add-on deleted permanently" });
  } catch (error) {
    console.error("Addon deletion failed:", error);
    return jsonError("Failed to delete add-on", 500);
  }
}
