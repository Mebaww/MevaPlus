import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req, { params }) {

    const restaurantId = 5
  try {
    const { id: dishId } = params;
    const body = await req.json();
    
    const { recipeItems } = body; // Array of recipe items

    if (!recipeItems || !Array.isArray(recipeItems) || recipeItems.length === 0) {
      return NextResponse.json(
        { success: false, error: "Recipe items array is required" },
        { status: 400 }
      );
    }

    // Validate dish exists
    const dish = await prisma.dish.findFirst({
      where: { 
        id: parseInt(dishId),
        restaurantId, // TODO: Get from auth
        isDeleted: false 
      },
    });

    if (!dish) {
      return NextResponse.json(
        { success: false, error: "Dish not found" },
        { status: 404 }
      );
    }

    // Validate all ingredients exist
    const ingredientIds = recipeItems.map(item => item.ingredientId);
    const existingIngredients = await prisma.ingredient.findMany({
      where: { 
        id: { in: ingredientIds },
        restaurantId,
        isDeleted: false 
      },
      select: { id: true }
    });

    const existingIngredientIds = existingIngredients.map(ing => ing.id);
    const missingIngredients = ingredientIds.filter(id => !existingIngredientIds.includes(id));

    if (missingIngredients.length > 0) {
      return NextResponse.json(
        { 
          success: false, 
          error: "Some ingredients not found",
          missingIngredients 
        },
        { status: 404 }
      );
    }

    // Use transaction for bulk creation
    const result = await prisma.$transaction(async (tx) => {
      // Delete existing recipe items for this dish (optional - or skip this for additive approach)
      await tx.recipeItem.deleteMany({
        where: { dishId: parseInt(dishId) }
      });

      // Create all recipe items
      const createdRecipeItems = await Promise.all(
        recipeItems.map(item =>
          tx.recipeItem.create({
            data: {
              dishId: parseInt(dishId),
              ingredientId: item.ingredientId,
              quantity: item.quantity,
              unitId: item.unitId,
              notes: item.notes || null,
              isOptional: item.isOptional || false,
              wasteFactor: item.wasteFactor || 0,
            },
            include: {
              ingredient: {
                include: {
                  unit: true,
                },
              },
              unit: true,
            },
          })
        )
      );

      return createdRecipeItems;
    });

    return NextResponse.json(
      { 
        success: true, 
        data: result,
        message: `Successfully added ${result.length} ingredients to recipe` 
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Error adding bulk recipe items:", error);
    return NextResponse.json(
      { success: false, error: "Failed to add ingredients to recipe" },
      { status: 500 }
    );
  }
}