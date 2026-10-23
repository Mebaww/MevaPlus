import prisma from "@/lib/prisma";
import { toPositiveInt } from "@/lib/api";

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
