import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toBoundedString, toPositiveInt } from "@/lib/api";
import { fromCents, hasAtMostTwoDecimals, toCents } from "@/lib/money";
import { validateDishIds } from "@/lib/tenant-validation";

const ALLOWED_ROLES = ["owner", "manager"];

interface ModifierOptionInput {
  id?: number | string | null;
  name?: string;
  price?: number | string;
}

interface ModifierGroupPayloadInput {
  name?: string;
  minSelect?: number | string;
  maxSelect?: number | string;
  required?: boolean;
  options?: ModifierOptionInput[];
  dishIds?: number[];
}

interface ParsedOption {
  id: number | null;
  name: string;
  price: number;
}

function parseGroupPayload(body: ModifierGroupPayloadInput) {
  const name = toBoundedString(body.name ?? "", { min: 1, max: 100 });
  if (!name) return { error: "Name is required and cannot exceed 100 characters" };

  const minSelect = body.minSelect === undefined ? 0 : Number(body.minSelect);
  const maxSelect = body.maxSelect === undefined ? 1 : Number(body.maxSelect);

  if (!Number.isInteger(minSelect) || minSelect < 0 || minSelect > 100) {
    return { error: "minSelect must be an integer between 0 and 100" };
  }
  if (!Number.isInteger(maxSelect) || maxSelect < 1 || maxSelect > 100) {
    return { error: "maxSelect must be an integer between 1 and 100" };
  }
  if (minSelect > maxSelect) {
    return { error: "minSelect cannot be greater than maxSelect" };
  }

  if (body.required !== undefined && typeof body.required !== "boolean") {
    return { error: "required must be a boolean" };
  }

  const options = Array.isArray(body.options) ? body.options : [];
  if (options.length > 50) return { error: "A group cannot have more than 50 options" };

  const parsedOptions: ParsedOption[] = [];
  for (const option of options) {
    const optionName = toBoundedString(option?.name ?? "", { min: 1, max: 100 });
    const priceCents = option?.price === undefined ? 0 : toCents(option.price);
    if (!optionName) return { error: "Every modifier option needs a valid name" };
    if (
      priceCents === null ||
      priceCents < 0 ||
      priceCents > 1_000_000_000 ||
      (option?.price !== undefined && !hasAtMostTwoDecimals(option.price))
    ) {
      return {
        error: "Modifier option prices must be non-negative with at most 2 decimals",
      };
    }
    parsedOptions.push({
      id: option?.id === undefined || option?.id === null ? null : toPositiveInt(option.id),
      name: optionName,
      price: fromCents(priceCents),
    });
  }

  return {
    data: {
      name,
      minSelect,
      maxSelect,
      required: body.required === true,
    },
    options: parsedOptions,
  };
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body: ModifierGroupPayloadInput;
  try {
    body = (await req.json()) as ModifierGroupPayloadInput;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = parseGroupPayload(body);
  if (parsed.error || !parsed.data) return jsonError(parsed.error ?? "Invalid payload", 400);

  const dishResult = await validateDishIds(context.restaurantId, body.dishIds ?? []);
  if (dishResult.error) return jsonError(dishResult.error, 400);
  const validatedDishIds = dishResult.ids ?? [];

  try {
    const modifierGroup = await prisma.$transaction(async (tx) => {
      const group = await tx.modifierGroup.create({
        data: { ...parsed.data, restaurantId: context.restaurantId },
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
          data: validatedDishIds.map((dishId) => ({ dishId, modifierGroupId: group.id })),
        });
      }

      return tx.modifierGroup.findUnique({
        where: { id: group.id },
        include: {
          options: { where: { isDeleted: false } },
          dishes: { include: { dish: true } },
        },
      });
    });

    return jsonSuccess({ modifierGroup }, { status: 201 });
  } catch (error) {
    console.error("Create modifierGroup error:", error);
    return jsonError("Failed to create modifier group", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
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

  const parsed = parseGroupPayload(body);
  if (parsed.error || !parsed.data) return jsonError(parsed.error ?? "Invalid payload", 400);

  let dishIds: number[] | undefined;
  if (Array.isArray(body.dishIds)) {
    const dishResult = await validateDishIds(context.restaurantId, body.dishIds);
    if (dishResult.error) return jsonError(dishResult.error, 400);
    dishIds = dishResult.ids;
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

      await tx.modifierGroup.update({ where: { id }, data: parsed.data });

      const incomingOptionIds = new Set(
        parsed.options.filter((option) => option.id).map((option) => option.id!)
      );
      const removedOptionIds = [...existingOptionIds].filter((optionId) => !incomingOptionIds.has(optionId));

      if (removedOptionIds.length > 0) {
        await tx.modifierOption.updateMany({
          where: { id: { in: removedOptionIds } },
          data: { isDeleted: true, deletedAt: new Date() },
        });
      }

      for (const option of parsed.options) {
        if (option.id) {
          await tx.modifierOption.update({
            where: { id: option.id },
            data: { name: option.name, price: option.price },
          });
        } else {
          await tx.modifierOption.create({
            data: { name: option.name, price: option.price, modifierGroupId: id },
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

      return tx.modifierGroup.findUnique({
        where: { id },
        include: {
          options: { where: { isDeleted: false } },
          dishes: { include: { dish: true } },
        },
      });
    });

    return jsonSuccess({ modifierGroup });
  } catch (error: unknown) {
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
  const context = await requireTenant(ALLOWED_ROLES);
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

      return jsonSuccess(null, {
        message: "Modifier group and its options soft-deleted due to existing associations",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.modifierOption.deleteMany({ where: { modifierGroupId: id } });
      await tx.modifierGroup.delete({ where: { id } });
    });

    return jsonSuccess(null, {
      message: "Modifier group and its options deleted permanently",
    });
  } catch (error) {
    console.error("Delete modifierGroup error:", error);
    return jsonError("Failed to delete modifier group", 500);
  }
}
