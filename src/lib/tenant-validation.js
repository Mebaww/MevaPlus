import prisma from "@/lib/prisma";
import { toPositiveInt } from "@/lib/api";

export async function validateDishIds(restaurantId, dishIds) {
  if (!Array.isArray(dishIds)) {
    return { error: "dishIds must be an array" };
  }

  const ids = [...new Set(dishIds.map((id) => toPositiveInt(id)))];
  if (ids.some((id) => !id)) {
    return { error: "dishIds contain an invalid identifier" };
  }

  if (ids.length === 0) return { ids };

  const count = await prisma.dish.count({
    where: { id: { in: ids }, restaurantId, isDeleted: false },
  });

  if (count !== ids.length) {
    return { error: "One or more dishes do not belong to this restaurant" };
  }

  return { ids };
}

export async function validateSection(restaurantId, sectionId) {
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

export async function validateCategory(restaurantId, categoryId) {
  const id = toPositiveInt(categoryId);
  if (!id) return { error: "Invalid category identifier" };

  const category = await prisma.category.findFirst({
    where: { id, restaurantId, isDeleted: false },
    select: { id: true },
  });

  if (!category) return { error: "Category not found in this restaurant" };
  return { id };
}

export async function validateTableIds(restaurantId, tableIds) {
  if (!Array.isArray(tableIds)) {
    return { error: "tableIds must be an array" };
  }

  const ids = [...new Set(tableIds.map((id) => toPositiveInt(id)))];
  if (ids.some((id) => !id)) {
    return { error: "tableIds contain an invalid identifier" };
  }

  if (ids.length === 0) return { ids };

  const count = await prisma.table.count({
    where: { id: { in: ids }, restaurantId, isDeleted: false },
  });

  if (count !== ids.length) {
    return { error: "One or more tables do not belong to this restaurant" };
  }

  return { ids };
}
