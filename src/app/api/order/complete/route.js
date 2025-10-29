import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { visitId } = await req.json();

    if (!visitId) {
      return NextResponse.json(
        { error: "Missing visitId" },
        { status: 400 }
      );
    }

    // Fetch the visit first to get the orders
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        orders: {
          where: {
            status: { not: "cancelled" }
          },
          select: { id: true }
        },
      },
    });

    if (!visit) {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }

    // Validate visit status
    if (visit.status === "closed") {
      return NextResponse.json(
        { error: "Visit is already closed" },
        { status: 400 }
      );
    }

    if (visit.status !== "paid") {
      return NextResponse.json(
        { error: "Visit must be marked as paid before closing" },
        { status: 400 }
      );
    }

    // Get restaurant settings to check if ingredient tracking is enabled
    const restaurantSettings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId: session.user.restaurantId }
    });

    // Check if stock movements already exist for this visit
    const existingStockMovements = await prisma.stockMovement.findMany({
      where: {
        orderId: {
          in: visit.orders.map(order => order.id)
        }
      },
      select: { id: true, orderId: true }
    });

    const hasExistingStockMovements = existingStockMovements.length > 0;

    // Now fetch the complete visit data with all necessary includes for processing
    const fullVisit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        orders: {
          where: {
            status: { not: "cancelled" }
          },
          include: {
            items: {
              where: { isVoided: false },
              include: {
                dish: {
                  include: {
                    recipeItems: {
                      where: { isDeleted: false },
                      include: {
                        ingredient: {
                          include: {
                            unit: true,
                          },
                        },
                        unit: true,
                      },
                    },
                  },
                },
                addOns: true,
                modifierSelections: { 
                  include: { 
                    modifierOption: {
                      include: {
                        ModifierOptionRecipe: {
                          where: { isDeleted: false },
                          include: {
                            ingredient: {
                              include: {
                                unit: true,
                              },
                            },
                            unit: true,
                          },
                        },
                      },
                    },
                    modifierGroup: true,
                  } 
                },
              },
            },
            table: true,
            user: { select: { id: true, name: true, role: true } },
          },
        },
        table: true,
      },
    });

    // Use transaction for all database operations
    const result = await prisma.$transaction(async (tx) => {
      let movementsData = [];
      let totalConsumptionCost = 0;

      // Handle stock movement creation if:
      // 1. Ingredient tracking is enabled
      // 2. No stock movements exist for this visit
      // 3. There are orders to process
      if (restaurantSettings?.trackIngredients === true && 
          !hasExistingStockMovements && 
          fullVisit.orders.length > 0) {
        
        console.log(`Creating stock movements for visit #${visitId}`);

        // Process all orders in the visit
        for (const order of fullVisit.orders) {
          for (const item of order.items) {
            // Process main dish recipe items
            const dishRecipeItems = item.dish.recipeItems;
            if (dishRecipeItems && dishRecipeItems.length > 0) {
              for (const recipe of dishRecipeItems) {
                const ingredient = recipe.ingredient;
                if (!ingredient) {
                  console.warn(`Ingredient ${recipe.ingredientId} not found, skipping`);
                  continue;
                }

                const previousStock = ingredient.currentStock;
                const consumedQtyInBaseUnits = recipe.quantity * item.quantity;
                const consumptionCost = consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
                totalConsumptionCost += consumptionCost;
                const newStock = previousStock - consumedQtyInBaseUnits;

                // Update ingredient stock
                await tx.ingredient.update({
                  where: { id: recipe.ingredientId },
                  data: { currentStock: newStock },
                });

                // Prepare movement entry for dish recipe
                movementsData.push({
                  movementType: "CONSUMPTION",
                  restaurantId: session.user.restaurantId,
                  ingredientId: recipe.ingredientId,
                  unitId: ingredient.unitId,
                  quantity: consumedQtyInBaseUnits,
                  previousStock,
                  newStock,
                  cost: consumptionCost,
                  orderId: order.id,
                  userId: order.user?.id || session.user.id,
                  notes: `Consumed for ${item.quantity}x ${item.dish.name} (${recipe.quantity} ${ingredient.unit.symbol} per dish) - Visit #${visitId}`,
                });

                console.log(`Dish recipe: ${consumedQtyInBaseUnits} ${ingredient.unit.symbol} of ${ingredient.name} for ${consumptionCost.toFixed(2)} ETB`);
              }
            }

            // Process modifier option recipe items
            if (item.modifierSelections && item.modifierSelections.length > 0) {
              for (const modifierSelection of item.modifierSelections) {
                const modifierOption = modifierSelection.modifierOption;
                const modifierRecipes = modifierOption.ModifierOptionRecipe;

                if (modifierRecipes && modifierRecipes.length > 0) {
                  for (const modifierRecipe of modifierRecipes) {
                    const ingredient = modifierRecipe.ingredient;
                    if (!ingredient) {
                      console.warn(`Ingredient ${modifierRecipe.ingredientId} not found for modifier option, skipping`);
                      continue;
                    }

                    const previousStock = ingredient.currentStock;
                    const consumedQtyInBaseUnits = modifierRecipe.quantity * item.quantity;
                    const consumptionCost = consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
                    totalConsumptionCost += consumptionCost;
                    const newStock = previousStock - consumedQtyInBaseUnits;

                    // Update ingredient stock
                    await tx.ingredient.update({
                      where: { id: modifierRecipe.ingredientId },
                      data: { currentStock: newStock },
                    });

                    // Prepare movement entry for modifier option recipe
                    movementsData.push({
                      movementType: "CONSUMPTION",
                      restaurantId: session.user.restaurantId,
                      ingredientId: modifierRecipe.ingredientId,
                      unitId: ingredient.unitId,
                      quantity: consumedQtyInBaseUnits,
                      previousStock,
                      newStock,
                      cost: consumptionCost,
                      orderId: order.id,
                      userId: order.user?.id || session.user.id,
                      notes: `Consumed for ${item.quantity}x ${modifierOption.name} modifier (${modifierRecipe.quantity} ${ingredient.unit.symbol} per option) with ${item.dish.name} - Visit #${visitId}`,
                    });

                    console.log(`Modifier recipe: ${consumedQtyInBaseUnits} ${ingredient.unit.symbol} of ${ingredient.name} for modifier ${modifierOption.name} - ${consumptionCost.toFixed(2)} ETB`);
                  }
                }
              }
            }
          }

          // Log profitability analysis for each order
          const orderTotal = order.totalAmount || 0;
          const orderIngredientCost = movementsData
            .filter(m => m.orderId === order.id)
            .reduce((sum, m) => sum + m.cost, 0);
          const profitAfterIngredients = orderTotal - orderIngredientCost;
          const profitMargin = orderTotal > 0 ? (profitAfterIngredients / orderTotal) * 100 : 0;

          console.log(`Order #${order.id} profitability: ${profitMargin.toFixed(1)}% (Revenue: ${orderTotal} ETB, Ingredients: ${orderIngredientCost.toFixed(2)} ETB)`);
        }

        // Record all stock movements (both dish and modifier recipes)
        if (movementsData.length > 0) {
          await tx.stockMovement.createMany({ data: movementsData });
          console.log(`Created ${movementsData.length} stock movements for visit #${visitId}, total ingredient cost: ${totalConsumptionCost.toFixed(2)} ETB`);
        } else {
          console.log(`No stock movements to create for visit #${visitId}`);
        }
      } else if (restaurantSettings?.trackIngredients === true && hasExistingStockMovements) {
        console.log(`Stock movements already exist for visit #${visitId}, skipping stock deduction`);
      } else if (!restaurantSettings?.trackIngredients) {
        console.log(`Ingredient tracking is disabled for restaurant, skipping stock movements`);
      }

      // Update orders (non-cancelled only) to completed status
      if (fullVisit.orders.length > 0) {
        await tx.order.updateMany({
          where: { 
            visitId,
            status: { not: "cancelled" }
          },
          data: { status: "completed" },
        });
      }

      // Update visit status
      const updatedVisit = await tx.visit.update({
        where: { id: visitId },
        data: {
          status: "closed",
          endedAt: new Date(),
        },
        include: {
          table: true,
          orders: {
            where: {
              status: { not: "cancelled" }
            },
            include: {
              items: {
                where: { isVoided: false }
              }
            }
          },
        },
      });

      // Free the table if it exists
      if (fullVisit.table) {
        await tx.table.update({
          where: { id: fullVisit.table.id },
          data: { status: "available" },
        });
      }

      return {
        visit: updatedVisit,
        stockMovementsCreated: !hasExistingStockMovements && restaurantSettings?.trackIngredients === true,
        movementsCount: movementsData.length
      };
    });

    return NextResponse.json({ 
      success: true, 
      visit: result.visit,
      stockMovementsCreated: result.stockMovementsCreated,
      movementsCount: result.movementsCount
    }, { status: 200 });

  } catch (error) {
    console.error("Visit complete error:", error);
    
    // Handle specific Prisma errors
    if (error.code === 'P2025') {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }
    
    if (error.message.includes("already closed") || error.message.includes("must be marked as paid")) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    // Handle insufficient stock error
    if (error.message.includes("Insufficient stock")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}