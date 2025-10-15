import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET() {
  
    const session = getServerSession(authOptions)
  
    const restaurantId = session?.user?.restaurantId
  try {
    
    const dishes = await prisma.dish.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      include: {
        recipeItems: {
          include: {
            ingredient: {
              include: { unit: true },
            },
            unit: true,
          },
          orderBy: { id: "asc" },
        },
        category: true,
      },
      orderBy: { id: "asc" },
    });

    if (!dishes || dishes.length === 0) {
      return NextResponse.json(
        { success: false, error: "No dishes found" },
        { status: 404 }
      );
    }

    // Compute cost analysis for each dish
    const dishesWithAnalysis = dishes.map((dish) => {
      let totalCost = 0;
      let requiredIngredientsCost = 0;
      let optionalIngredientsCost = 0;

      const recipeWithDetails = dish.recipeItems.map((item) => {
        const actualQuantity = item.quantity * (1 + item.wasteFactor);
        const itemCost = actualQuantity * item.ingredient.costPerUnit;

        totalCost += itemCost;
        if (item.isOptional) optionalIngredientsCost += itemCost;
        else requiredIngredientsCost += itemCost;

        return {
          ...item,
          actualQuantity,
          cost: itemCost,
          costPercentage: dish.price
            ? ((itemCost / dish.price) * 100).toFixed(1)
            : "0.0",
        };
      });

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
    });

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


  const session = getServerSession(authOptions)

  const restaurantId = session?.user?.restaurantId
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
export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const { id: dishId } = params;

  if (!restaurantId) return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });

  try {
    const { recipeItems } = await req.json();
    if (!recipeItems?.length) return NextResponse.json({ success: false, error: "Recipe items required" }, { status: 400 });

    const dish = await prisma.dish.findFirst({ where: { id: parseInt(dishId), restaurantId, isDeleted: false } });
    if (!dish) return NextResponse.json({ success: false, error: "Dish not found" }, { status: 404 });

    const result = await prisma.$transaction(async (tx) => {
      await tx.recipeItem.deleteMany({ where: { dishId: parseInt(dishId) } });
      return Promise.all(
        recipeItems.map(item => tx.recipeItem.create({
          data: {
            dishId: parseInt(dishId),
            ingredientId: item.ingredientId,
            quantity: item.quantity,
            unitId: item.unitId,
            notes: item.notes || null,
            isOptional: item.isOptional || false,
            wasteFactor: item.wasteFactor || 0,
          },
          include: { ingredient: { include: { unit: true } }, unit: true },
        }))
      );
    });

    return NextResponse.json({ success: true, data: result, message: `Updated recipe with ${result.length} items` });
  } catch (err) {
    console.error("Error updating recipe:", err);
    return NextResponse.json({ success: false, error: "Failed to update recipe" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const { id: dishId } = params;

  if (!restaurantId) return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });

  try {
    const dish = await prisma.dish.findFirst({ where: { id: parseInt(dishId), restaurantId, isDeleted: false } });
    if (!dish) return NextResponse.json({ success: false, error: "Dish not found" }, { status: 404 });

    await prisma.recipeItem.deleteMany({ where: { dishId: parseInt(dishId) } });

    return NextResponse.json({ success: true, message: "Recipe deleted successfully" });
  } catch (err) {
    console.error("Error deleting recipe:", err);
    return NextResponse.json({ success: false, error: "Failed to delete recipe" }, { status: 500 });
  }
}