import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  isPlainObject,
  jsonError,
  jsonSuccess,
  requireTenant,
  toPositiveInt,
  type AuthSuccess,
} from "@/lib/api";
import { ADMIN_SETUP_ROLES } from "@/lib/menu-payloads";
import { validateRecipeItems } from "@/lib/tenant-validation";
import { convertBetweenUnits } from "@/lib/unitConversions";
import type { InventoryUnit } from "@/types/inventory";

const RECIPE_INCLUDE = {
  ingredient: { include: { unit: true } },
  unit: true,
} as const;

function lineCost(
  quantity: number,
  unit: InventoryUnit | null | undefined,
  ingredient: {
    unit: InventoryUnit;
    costPerUnit: number;
  },
  wasteFactor = 0
) {
  const baseQuantity = convertBetweenUnits(quantity, unit, ingredient.unit) ?? quantity;
  const actualQuantity = baseQuantity * (1 + wasteFactor);
  return {
    baseQuantity,
    actualQuantity,
    cost: actualQuantity * ingredient.costPerUnit,
  };
}

function percentage(cost: number, price: number | null | undefined) {
  return price ? ((cost / price) * 100).toFixed(1) : "0.0";
}

export async function GET() {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  try {
    const dishes = await prisma.dish.findMany({
      where: { restaurantId: context.restaurantId, isDeleted: false },
      include: {
        recipeItems: {
          where: { isDeleted: false },
          include: RECIPE_INCLUDE,
        },
        category: true,
        addOns: {
          include: {
            addOn: {
              include: {
                AddOnRecipe: {
                  where: { isDeleted: false },
                  include: RECIPE_INCLUDE,
                },
              },
            },
          },
        },
        modifierGroups: {
          include: {
            modifierGroup: {
              include: {
                options: {
                  include: {
                    ModifierOptionRecipe: {
                      where: { isDeleted: false },
                      include: RECIPE_INCLUDE,
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { id: "asc" },
    });

    const data = dishes.map((dish) => {
      let mainDishCost = 0;
      let requiredIngredientsCost = 0;
      let optionalIngredientsCost = 0;

      const recipeItems = dish.recipeItems.map((item) => {
        const { actualQuantity, cost } = lineCost(
          item.quantity,
          item.unit,
          item.ingredient,
          item.wasteFactor
        );
        mainDishCost += cost;
        if (item.isOptional) optionalIngredientsCost += cost;
        else requiredIngredientsCost += cost;

        return {
          ...item,
          actualQuantity,
          convertedQty: actualQuantity,
          cost,
          costPercentage: percentage(cost, dish.price),
        };
      });

      const addOns = dish.addOns.map((relation) => {
        const addOn = relation.addOn;
        let totalCost = 0;
        const items = addOn.AddOnRecipe.map((recipe) => {
          const { actualQuantity, cost } = lineCost(
            recipe.quantity,
            recipe.unit,
            recipe.ingredient,
            recipe.wasteFactor
          );
          totalCost += cost;
          return {
            ...recipe,
            actualQuantity,
            convertedQty: actualQuantity,
            cost,
            costPercentage: percentage(cost, addOn.price),
          };
        });

        return {
          addOn: { id: addOn.id, name: addOn.name, price: addOn.price },
          recipeItems: items,
          totalCost,
          profitMargin: addOn.price - totalCost,
          profitPercentage: percentage(addOn.price - totalCost, addOn.price),
        };
      });

      const modifiers = dish.modifierGroups.map((relation) => {
        const group = relation.modifierGroup;
        const options = group.options.map((option) => {
          let totalCost = 0;
          const items = option.ModifierOptionRecipe.map((recipe) => {
            const { actualQuantity, cost } = lineCost(
              recipe.quantity,
              recipe.unit,
              recipe.ingredient,
              recipe.wasteFactor
            );
            totalCost += cost;
            return {
              ...recipe,
              actualQuantity,
              convertedQty: actualQuantity,
              cost,
              costPercentage: percentage(cost, option.price),
            };
          });

          return {
            option: {
              id: option.id,
              name: option.name,
              price: option.price,
              modifierGroup: group.name,
            },
            recipeItems: items,
            totalCost,
            profitMargin: option.price - totalCost,
            profitPercentage: percentage(option.price - totalCost, option.price),
          };
        });

        return {
          modifierGroup: {
            id: group.id,
            name: group.name,
            required: group.required,
            minSelect: group.minSelect,
            maxSelect: group.maxSelect,
          },
          options,
        };
      });

      const totalAddOnsCost = addOns.reduce((sum, item) => sum + item.totalCost, 0);
      const totalModifiersCost = modifiers.reduce(
        (sum, group) =>
          sum + group.options.reduce((inner, option) => inner + option.totalCost, 0),
        0
      );
      const totalPotentialCost = mainDishCost + totalAddOnsCost + totalModifiersCost;
      const profitMargin = dish.price - mainDishCost;

      return {
        type: "dish",
        dish: {
          id: dish.id,
          name: dish.name,
          description: dish.description,
          price: dish.price,
          category: dish.category?.name,
        },
        recipeItems,
        costAnalysis: {
          mainDishCost,
          totalAddOnsCost,
          totalModifiersCost,
          totalPotentialCost,
          requiredIngredientsCost,
          optionalIngredientsCost,
          profitMargin,
          profitPercentage: percentage(profitMargin, dish.price),
          recommendedPrice: Math.round(mainDishCost * 3),
        },
        addOns,
        modifiers,
        stats: {
          totalIngredients: recipeItems.length,
          requiredIngredients: recipeItems.filter((item) => !item.isOptional).length,
          optionalIngredients: recipeItems.filter((item) => item.isOptional).length,
          totalAddOns: addOns.length,
          totalModifierGroups: modifiers.length,
        },
      };
    });

    if (data.length === 0) {
      return jsonError("No dishes found", 404);
    }

    return jsonSuccess(data, { message: `${data.length} recipes` });
  } catch (error) {
    console.error("Error fetching recipes:", error);
    return jsonError("Failed to fetch recipes", 500);
  }
}

async function saveRecipe(
  context: AuthSuccess & { restaurantId: number },
  body: unknown
) {
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  const dishId = toPositiveInt(body.dishId);
  if (!dishId) return jsonError("Valid dish ID is required", 400);

  const parsed = await validateRecipeItems(context.restaurantId, body.recipeItems);
  if (parsed.error) return jsonError(parsed.error, 400);
  const items = parsed.items ?? [];

  if (items.length === 0) {
    return jsonError("Recipe items are required", 400);
  }

  const dish = await prisma.dish.findFirst({
    where: { id: dishId, restaurantId: context.restaurantId, isDeleted: false },
    select: { id: true },
  });
  if (!dish) return jsonError("Dish not found", 404);

  const ingredients = await prisma.ingredient.findMany({
    where: {
      id: { in: items.map((item) => item.ingredientId) },
      restaurantId: context.restaurantId,
      isDeleted: false,
    },
    include: { unit: true },
  });
  const ingredientById = new Map(
    ingredients.map((ingredient) => [ingredient.id, ingredient])
  );

  const units = await prisma.unit.findMany({
    where: {
      id: { in: items.map((item) => item.unitId) },
      restaurantId: context.restaurantId,
      isDeleted: false,
    },
  });
  const unitById = new Map(units.map((unit) => [unit.id, unit]));

  for (const item of items) {
    const ingredient = ingredientById.get(item.ingredientId);
    const unit = unitById.get(item.unitId);
    if (!ingredient || !unit) {
      return jsonError("One or more ingredients or units were not found", 404);
    }
    if (convertBetweenUnits(item.quantity, unit, ingredient.unit) === null) {
      return jsonError(
        `Unit ${unit.symbol} is not compatible with ${ingredient.unit.symbol} for ${ingredient.name}`,
        400
      );
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    await tx.recipeItem.deleteMany({ where: { dishId } });

    const rows = [];
    for (const item of items) {
      rows.push(
        await tx.recipeItem.create({
          data: {
            dishId,
            ingredientId: item.ingredientId,
            quantity: item.quantity,
            unitId: item.unitId,
            notes: item.notes ?? null,
            isOptional: item.isOptional ?? false,
            wasteFactor: item.wasteFactor ?? 0,
          },
          include: RECIPE_INCLUDE,
        })
      );
    }
    return rows;
  });

  return jsonSuccess(created, {
    message: `Recipe updated with ${created.length} ingredients`,
  });
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  try {
    return await saveRecipe(context, body);
  } catch (error) {
    console.error("Error saving recipe:", error);
    return jsonError("Failed to save recipe", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  try {
    return await saveRecipe(context, body);
  } catch (error) {
    console.error("Error updating recipe:", error);
    return jsonError("Failed to update recipe", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  if (!isPlainObject(body)) return jsonError("Invalid request body", 400);

  const dishId = toPositiveInt(body.dishId);
  if (!dishId) return jsonError("Valid dish ID is required", 400);

  try {
    const dish = await prisma.dish.findFirst({
      where: { id: dishId, restaurantId: context.restaurantId, isDeleted: false },
      select: { id: true },
    });
    if (!dish) return jsonError("Dish not found", 404);

    await prisma.recipeItem.deleteMany({ where: { dishId } });

    return jsonSuccess(null, { message: "Recipe deleted successfully" });
  } catch (error) {
    console.error("Error deleting recipe:", error);
    return jsonError("Failed to delete recipe", 500);
  }
}
