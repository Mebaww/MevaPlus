import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

async function convertQuantity(quantity, fromUnitId, toUnitId) {
  if (fromUnitId === toUnitId) return quantity;

  const [from, to] = await Promise.all([
    prisma.unit.findUnique({ where: { id: fromUnitId } }),
    prisma.unit.findUnique({ where: { id: toUnitId } }),
  ]);

  if (!from || !to) throw new Error("Invalid units");
  if (from.unitType !== to.unitType) throw new Error("Incompatible unit types");

  const fromFactor = from.isBaseUnit ? 1 : from.conversionFactor;
  const toFactor = to.isBaseUnit ? 1 : to.conversionFactor;

  const baseQty = quantity * fromFactor;
  const converted = baseQty / toFactor;

  return converted;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const restaurantId = 5
  // const restaurantId = session?.user?.restaurantId;

  // const allowedRoles = ["owner", "manager"];
  // // Check authentication
  // if (!session) {
  //   return new Response("Unauthorized", { status: 403 });
  // }
  // if (!allowedRoles.includes(session?.user?.role)) {
  //   return new Response("Unauthorized", { status: 403 });
  // }

  try {
    const dishes = await prisma.dish.findMany({
      where: { restaurantId, isDeleted: false },
      include: {
        recipeItems: {
          include: {
            ingredient: { include: { unit: true } },
            unit: true,
          },
        },
        category: true,
        // Include add-ons with their recipes
        addOns: {
          include: {
            addOn: {
              include: {
                AddOnRecipe: {
                  include: {
                    ingredient: { include: { unit: true } },
                    unit: true,
                  },
                },
              },
            },
          },
        },
        // Include modifier groups with their options and recipes
        modifierGroups: {
          include: {
            modifierGroup: {
              include: {
                options: {
                  include: {
                    ModifierOptionRecipe: {
                      include: {
                        ingredient: { include: { unit: true } },
                        unit: true,
                      },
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

    if (!dishes?.length)
      return NextResponse.json(
        { success: false, error: "No dishes found" },
        { status: 404 }
      );

    const dishesWithAnalysis = await Promise.all(
      dishes.map(async (dish) => {
        // Calculate main dish cost
        let mainDishCost = 0;
        let requiredIngredientsCost = 0;
        let optionalIngredientsCost = 0;

        const recipeWithDetails = await Promise.all(
          dish.recipeItems.map(async (item) => {
            const actualQuantity = item.quantity * (1 + item.wasteFactor);
            const itemCost = actualQuantity * item.ingredient.costPerUnit;
            mainDishCost += itemCost;
            if (item.isOptional) optionalIngredientsCost += itemCost;
            else requiredIngredientsCost += itemCost;

            return {
              ...item,
              actualQuantity,
              convertedQty: actualQuantity,
              cost: itemCost,
              costPercentage: dish.price
                ? ((itemCost / dish.price) * 100).toFixed(1)
                : "0.0",
            };
          })
        );

        // Calculate add-ons cost
        const addOnsAnalysis = dish.addOns.map((addOnRelation) => {
          const addOn = addOnRelation.addOn;
          let addOnCost = 0;

          const addOnRecipeDetails = addOn.AddOnRecipe.map((recipe) => {
            const actualQuantity = recipe.quantity * (1 + recipe.wasteFactor);
            const itemCost = actualQuantity * recipe.ingredient.costPerUnit;
            addOnCost += itemCost;

            return {
              ...recipe,
              actualQuantity,
              convertedQty: actualQuantity,
              cost: itemCost,
              costPercentage: addOn.price
                ? ((itemCost / addOn.price) * 100).toFixed(1)
                : "0.0",
            };
          });

          return {
            addOn: {
              id: addOn.id,
              name: addOn.name,
              price: addOn.price,
            },
            recipeItems: addOnRecipeDetails,
            totalCost: addOnCost,
            profitMargin: addOn.price - addOnCost,
            profitPercentage: addOn.price
              ? (((addOn.price - addOnCost) / addOn.price) * 100).toFixed(1)
              : "0.0",
          };
        });

        // Calculate modifiers cost
        const modifiersAnalysis = dish.modifierGroups.map(
          (modGroupRelation) => {
            const modifierGroup = modGroupRelation.modifierGroup;

            const optionsAnalysis = modifierGroup.options.map((option) => {
              let optionCost = 0;

              const optionRecipeDetails = option.ModifierOptionRecipe.map(
                (recipe) => {
                  const actualQuantity =
                    recipe.quantity * (1 + recipe.wasteFactor);
                  const itemCost =
                    actualQuantity * recipe.ingredient.costPerUnit;
                  optionCost += itemCost;

                  return {
                    ...recipe,
                    actualQuantity,
                    convertedQty: actualQuantity,
                    cost: itemCost,
                    costPercentage: option.price
                      ? ((itemCost / option.price) * 100).toFixed(1)
                      : "0.0",
                  };
                }
              );

              return {
                option: {
                  id: option.id,
                  name: option.name,
                  price: option.price,
                  modifierGroup: modifierGroup.name,
                },
                recipeItems: optionRecipeDetails,
                totalCost: optionCost,
                profitMargin: option.price - optionCost,
                profitPercentage: option.price
                  ? (
                      ((option.price - optionCost) / option.price) *
                      100
                    ).toFixed(1)
                  : "0.0",
              };
            });

            return {
              modifierGroup: {
                id: modifierGroup.id,
                name: modifierGroup.name,
                required: modifierGroup.required,
                minSelect: modifierGroup.minSelect,
                maxSelect: modifierGroup.maxSelect,
              },
              options: optionsAnalysis,
            };
          }
        );

        // Calculate total potential cost (dish + all add-ons + all modifiers)
        const totalAddOnsCost = addOnsAnalysis.reduce(
          (sum, addOn) => sum + addOn.totalCost,
          0
        );
        const totalModifiersCost = modifiersAnalysis.reduce(
          (sum, modGroup) =>
            sum +
            modGroup.options.reduce(
              (optSum, option) => optSum + option.totalCost,
              0
            ),
          0
        );

        const totalPotentialCost =
          mainDishCost + totalAddOnsCost + totalModifiersCost;

        // Calculate profit margins
        const mainDishProfitMargin = dish.price - mainDishCost;
        const mainDishProfitPercentage = dish.price
          ? ((mainDishProfitMargin / dish.price) * 100).toFixed(1)
          : "0.0";

        return {
          type: "dish",
          dish: {
            id: dish.id,
            name: dish.name,
            description: dish.description,
            price: dish.price,
            category: dish.category?.name,
          },
          recipeItems: recipeWithDetails,
          costAnalysis: {
            mainDishCost,
            totalAddOnsCost,
            totalModifiersCost,
            totalPotentialCost,
            requiredIngredientsCost,
            optionalIngredientsCost,
            profitMargin: mainDishProfitMargin,
            profitPercentage: mainDishProfitPercentage,
            recommendedPrice: Math.round(mainDishCost * 3),
          },
          addOns: addOnsAnalysis,
          modifiers: modifiersAnalysis,
          stats: {
            totalIngredients: dish.recipeItems.length,
            requiredIngredients: dish.recipeItems.filter((i) => !i.isOptional)
              .length,
            optionalIngredients: dish.recipeItems.filter((i) => i.isOptional)
              .length,
            totalAddOns: addOnsAnalysis.length,
            totalModifierGroups: modifiersAnalysis.length,
          },
        };
      })
    );

    return NextResponse.json({
      success: true,
      count: dishesWithAnalysis.length,
      data: dishesWithAnalysis,
    });
  } catch (error) {
    console.error("Error fetching recipes:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch recipes" },
      { status: 500 }
    );
  }
}
export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;

  const allowedRoles = ["owner", "manager"];
  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const body = await req.json();
    const { recipeItems, dishId } = body;

    if (!recipeItems?.length)
      return NextResponse.json(
        { success: false, error: "Recipe items are required" },
        { status: 400 }
      );

    const dish = await prisma.dish.findFirst({
      where: { id: parseInt(dishId), restaurantId, isDeleted: false },
    });

    if (!dish)
      return NextResponse.json(
        { success: false, error: "Dish not found" },
        { status: 404 }
      );

    const ingredientIds = recipeItems.map((i) => i.ingredientId);
    const existingIngredients = await prisma.ingredient.findMany({
      where: { id: { in: ingredientIds }, restaurantId, isDeleted: false },
      select: { id: true },
    });
    const validIds = existingIngredients.map((i) => i.id);
    const missing = ingredientIds.filter((id) => !validIds.includes(id));

    if (missing.length)
      return NextResponse.json(
        { success: false, error: "Some ingredients not found", missing },
        { status: 404 }
      );

    // Save everything in a transaction
    const createdRecipeItems = await prisma.$transaction(async (tx) => {
      await tx.recipeItem.deleteMany({ where: { dishId: parseInt(dishId) } });

      return Promise.all(
        recipeItems.map(async (item) => {
          const ingredient = await tx.ingredient.findUnique({
            where: { id: item.ingredientId },
            include: { unit: true },
          });

          if (!ingredient) {
            throw new Error(`Ingredient ${item.ingredientId} not found`);
          }

          //  CRITICAL FIX: Convert display quantity to base unit before storing
          const convertedQuantity = await convertQuantity(
            item.quantity, // This is the display quantity (200, 10, 5, etc.)
            item.unitId, // This is the selected unit (gram - unitId: 27)
            ingredient.unitId // This is the ingredient's base unit (kg)
          );

          console.log(
            `Converting ${item.quantity} ${item.unitId} to base unit ${ingredient.unitId}: ${convertedQuantity}`
          );

          return tx.recipeItem.create({
            data: {
              dishId: parseInt(dishId),
              ingredientId: item.ingredientId,
              quantity: convertedQuantity, // Store the CONVERTED base quantity
              unitId: item.unitId, // Store the ORIGINAL selected unit
              notes: item.notes || null,
              isOptional: item.isOptional || false,
              wasteFactor: item.wasteFactor || 0,
            },
            include: {
              ingredient: { include: { unit: true } },
              unit: true,
            },
          });
        })
      );
    });

    return NextResponse.json({
      success: true,
      message: `Recipe updated with ${createdRecipeItems.length} ingredients`,
      data: createdRecipeItems,
    });
  } catch (error) {
    console.error("Error saving recipe:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to save recipe",
        details: error.message,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  const allowedRoles = ["owner", "manager"];
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  if (!restaurantId)
    return NextResponse.json(
      { success: false, error: "Not authenticated" },
      { status: 401 }
    );

  try {
    const body = await req.json();
    const { dishId } = body;
    const dish = await prisma.dish.findFirst({
      where: { id: parseInt(dishId), restaurantId, isDeleted: false },
    });
    if (!dish)
      return NextResponse.json(
        { success: false, error: "Dish not found" },
        { status: 404 }
      );

    await prisma.recipeItem.deleteMany({ where: { dishId: parseInt(dishId) } });

    return NextResponse.json({
      success: true,
      message: "Recipe deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting recipe:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete recipe" },
      { status: 500 }
    );
  }
}

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;

  const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    const { recipeItems, dishId } = body;

    if (!recipeItems?.length) {
      return NextResponse.json(
        { success: false, error: "Recipe items are required" },
        { status: 400 }
      );
    }

    // Verify dish exists and belongs to restaurant
    const dish = await prisma.dish.findFirst({
      where: {
        id: parseInt(dishId),
        restaurantId,
        isDeleted: false,
      },
    });

    if (!dish) {
      return NextResponse.json(
        { success: false, error: "Dish not found" },
        { status: 404 }
      );
    }

    // Validate all ingredients exist
    const ingredientIds = recipeItems.map((i) => i.ingredientId);
    const existingIngredients = await prisma.ingredient.findMany({
      where: {
        id: { in: ingredientIds },
        restaurantId,
        isDeleted: false,
      },
      select: { id: true },
    });

    const validIds = existingIngredients.map((i) => i.id);
    const missing = ingredientIds.filter((id) => !validIds.includes(id));

    if (missing.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Some ingredients not found",
          missing,
        },
        { status: 404 }
      );
    }

    // Update recipe in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Delete existing recipe items
      await tx.recipeItem.deleteMany({
        where: { dishId: parseInt(dishId) },
      });

      // Create new recipe items with converted quantities
      const createdRecipeItems = await Promise.all(
        recipeItems.map(async (item) => {
          const ingredient = await tx.ingredient.findUnique({
            where: { id: item.ingredientId },
            include: { unit: true },
          });

          if (!ingredient) {
            throw new Error(`Ingredient ${item.ingredientId} not found`);
          }

          // Convert display quantity to base unit for storage
          const convertedQty = await convertQuantity(
            item.quantity,
            item.unitId,
            ingredient.unitId
          );

          return tx.recipeItem.create({
            data: {
              dishId: parseInt(dishId),
              ingredientId: item.ingredientId,
              quantity: convertedQty, // Store converted base quantity
              unitId: item.unitId, // Store original display unit
              notes: item.notes?.trim() || null,
              isOptional: item.isOptional || false,
              wasteFactor: Math.max(0, parseFloat(item.wasteFactor) || 0),
            },
            include: {
              ingredient: { include: { unit: true } },
              unit: true,
            },
          });
        })
      );

      return createdRecipeItems;
    });

    return NextResponse.json({
      success: true,
      message: `Recipe updated with ${result.length} ingredients`,
      data: result,
    });
  } catch (error) {
    console.error("Error updating recipe:", error);

    if (
      error.message.includes("Ingredient") ||
      error.message.includes("unit")
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid recipe data",
          details: error.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to update recipe",
        details:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}
