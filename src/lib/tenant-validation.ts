import prisma from "@/lib/prisma";
import { toBoundedString, toPositiveInt } from "@/lib/api";
import type { RecipeItemInput, RecipeItemPayload } from "@/types/inventory";

export type ValidationResultIds =
  | { error: string; ids?: undefined }
  | { error?: undefined; ids: number[] };

export type ValidationResultId =
  | { error: string; id?: undefined }
  | { error?: undefined; id: number | null };

export async function validateDishIds(
  restaurantId: number,
  dishIds: unknown
): Promise<ValidationResultIds> {
  if (!Array.isArray(dishIds)) {
    return { error: "dishIds must be an array" };
  }

  const parsedIds = dishIds.map((id) => toPositiveInt(id));
  if (parsedIds.some((id): id is null => id === null)) {
    return { error: "dishIds contain an invalid identifier" };
  }

  const ids = [...new Set(parsedIds as number[])];
  if (ids.length === 0) return { ids };

  const count = await prisma.dish.count({
    where: { id: { in: ids }, restaurantId, isDeleted: false },
  });

  if (count !== ids.length) {
    return { error: "One or more dishes do not belong to this restaurant" };
  }

  return { ids };
}

export type ValidationResultRecipeItems =
  | { error: string; items?: undefined }
  | { error?: undefined; items: RecipeItemPayload[] };

/**
 * Validates recipe rows used by dishes, add-ons and modifier options.
 *
 * Both the ingredient and the unit must belong to the caller's restaurant,
 * otherwise a crafted request could reference another tenant's inventory.
 */
export async function validateRecipeItems(
  restaurantId: number,
  recipeItems: unknown
): Promise<ValidationResultRecipeItems> {
  if (recipeItems === undefined || recipeItems === null) {
    return { items: [] };
  }
  if (!Array.isArray(recipeItems)) {
    return { error: "recipeItems must be an array" };
  }
  if (recipeItems.length > 200) {
    return { error: "A recipe cannot contain more than 200 ingredients" };
  }

  const items: RecipeItemPayload[] = [];
  const seenIngredients = new Set<number>();

  for (const raw of recipeItems as RecipeItemInput[]) {
    const ingredientId = toPositiveInt(raw?.ingredientId);
    const unitId = toPositiveInt(raw?.unitId);
    const quantity = Number(raw?.quantity);

    if (!ingredientId) return { error: "Every recipe item needs a valid ingredient" };
    if (!unitId) return { error: "Every recipe item needs a valid unit" };
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return { error: "Recipe quantities must be greater than zero" };
    }
    if (seenIngredients.has(ingredientId)) {
      return { error: "An ingredient can only appear once per recipe" };
    }

    const notes =
      raw?.notes === undefined || raw?.notes === null || raw?.notes === ""
        ? null
        : toBoundedString(String(raw.notes), { min: 0, max: 500 });
    if (raw?.notes && !notes) {
      return { error: "Recipe notes cannot exceed 500 characters" };
    }

    const wasteFactor = raw?.wasteFactor === undefined ? 0 : Number(raw.wasteFactor);
    if (!Number.isFinite(wasteFactor) || wasteFactor < 0 || wasteFactor > 10) {
      return { error: "Waste factor must be between 0 and 10" };
    }

    if (raw?.isOptional !== undefined && typeof raw.isOptional !== "boolean") {
      return { error: "isOptional must be a boolean" };
    }

    seenIngredients.add(ingredientId);
    items.push({
      ingredientId,
      unitId,
      quantity,
      isOptional: raw?.isOptional === true,
      notes,
      wasteFactor,
    });
  }

  if (items.length === 0) return { items };

  const [ingredientCount, unitCount] = await Promise.all([
    prisma.ingredient.count({
      where: {
        id: { in: items.map((item) => item.ingredientId) },
        restaurantId,
        isDeleted: false,
      },
    }),
    prisma.unit.count({
      where: {
        id: { in: items.map((item) => item.unitId) },
        restaurantId,
        isDeleted: false,
      },
    }),
  ]);

  if (ingredientCount !== new Set(items.map((item) => item.ingredientId)).size) {
    return { error: "One or more ingredients do not belong to this restaurant" };
  }
  if (unitCount !== new Set(items.map((item) => item.unitId)).size) {
    return { error: "One or more units do not belong to this restaurant" };
  }

  return { items };
}

export async function validateSection(
  restaurantId: number,
  sectionId: unknown
): Promise<ValidationResultId> {
  if (sectionId === undefined || sectionId === null || sectionId === "") {
    return { id: null };
  }

  const id = toPositiveInt(sectionId);
  if (!id) return { error: "Invalid section identifier" };

  const section = await prisma.section.findFirst({
    where: { id, restaurantId, isDeleted: false },
    select: { id: true },
  });

  if (!section) return { error: "Section not found in this restaurant" };
  return { id };
}

export async function validateCategory(
  restaurantId: number,
  categoryId: unknown
): Promise<ValidationResultId> {
  const id = toPositiveInt(categoryId);
  if (!id) return { error: "Invalid category identifier" };

  const category = await prisma.category.findFirst({
    where: { id, restaurantId, isDeleted: false },
    select: { id: true },
  });

  if (!category) return { error: "Category not found in this restaurant" };
  return { id };
}

export async function validateTableIds(
  restaurantId: number,
  tableIds: unknown
): Promise<ValidationResultIds> {
  if (!Array.isArray(tableIds)) {
    return { error: "tableIds must be an array" };
  }

  const parsedIds = tableIds.map((id) => toPositiveInt(id));
  if (parsedIds.some((id): id is null => id === null)) {
    return { error: "tableIds contain an invalid identifier" };
  }

  const ids = [...new Set(parsedIds as number[])];
  if (ids.length === 0) return { ids };

  const count = await prisma.table.count({
    where: { id: { in: ids }, restaurantId, isDeleted: false },
  });

  if (count !== ids.length) {
    return { error: "One or more tables do not belong to this restaurant" };
  }

  return { ids };
}
