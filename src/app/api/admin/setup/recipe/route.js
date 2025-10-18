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
  const restaurantId = session?.user?.restaurantId;

  const allowedRoles = ["owner", "manager"]
    // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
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
        let totalCost = 0;
        let requiredIngredientsCost = 0;
        let optionalIngredientsCost = 0;

        const recipeWithDetails = await Promise.all(
          dish.recipeItems.map(async (item) => {
            // The quantity stored is ALREADY in base units, so just apply waste factor
            const actualQuantity = item.quantity * (1 + item.wasteFactor);

            // No conversion needed - quantity is already in base units
            const itemCost = actualQuantity * item.ingredient.costPerUnit;
            totalCost += itemCost;
            if (item.isOptional) optionalIngredientsCost += itemCost;
            else requiredIngredientsCost += itemCost;

            return {
              ...item,
              actualQuantity,
              convertedQty: actualQuantity, // Already in base units
              cost: itemCost,
              costPercentage: dish.price
                ? ((itemCost / dish.price) * 100).toFixed(1)
                : "0.0",
            };
          })
        );

        const profitMargin = dish.price - totalCost;
        const profitPercentage = dish.price
          ? ((profitMargin / dish.price) * 100).toFixed(1)
          : "0.0";

        return {
          dish: {
            id: dish.id,
            name: dish.name,
            description: dish.description,
            price: dish.price,
            category: dish.category?.name,
          },
          recipeItems: recipeWithDetails,
          costAnalysis: {
            totalCost,
            requiredIngredientsCost,
            optionalIngredientsCost,
            profitMargin,
            profitPercentage,
            recommendedPrice: Math.round(totalCost * 3),
          },
          stats: {
            totalIngredients: dish.recipeItems.length,
            requiredIngredients: dish.recipeItems.filter((i) => !i.isOptional)
              .length,
            optionalIngredients: dish.recipeItems.filter((i) => i.isOptional)
              .length,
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
 
  const allowedRoles = ["owner", "manager"]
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
  const allowedRoles = ["owner", "manager"]
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  if (!restaurantId)
    return NextResponse.json(
      { success: false, error: "Not authenticated" },
      { status: 401 }
    );

  try {
    const body = await req.json()
     const {dishId} = body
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
