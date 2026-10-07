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
    const body = await req.json();
    let targetVisitId = body.visitId;

    if (!targetVisitId && body.orderId) {
      const order = await prisma.order.findFirst({
        where: { id: body.orderId, restaurantId: session.user.restaurantId },
        select: { visitId: true },
      });
      targetVisitId = order?.visitId;
    }

    if (!targetVisitId) {
      return NextResponse.json(
        { error: "Missing visitId or orderId" },
        { status: 400 }
      );
    }

    const visitId = targetVisitId;

    // Get restaurant settings first to avoid extra queries
    const restaurantSettings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId: session.user.restaurantId }
    });

    // Fetch the visit with all necessary data in one optimized query
    const visit = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId: session.user.restaurantId },
      include: {
        orders: {
          where: { status: { not: "cancelled" } },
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
                          include: { unit: true },
                        },
                        unit: true,
                      },
                    },
                  },
                },
                // FIXED: Add add-on recipe support
                addOns: {
                  include: {
                    addOn: {
                      include: {
                        AddOnRecipe: {
                          where: { isDeleted: false },
                          include: {
                            ingredient: {
                              include: { unit: true },
                            },
                            unit: true,
                          },
                        },
                      },
                    },
                  },
                },
                modifierSelections: {
                  include: {
                    modifierOption: {
                      include: {
                        ModifierOptionRecipe: {
                          where: { isDeleted: false },
                          include: {
                            ingredient: {
                              include: { unit: true },
                            },
                            unit: true,
                          },
                        },
                      },
                    },
                    modifierGroup: true,
                  },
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

    // Check if stock movements already exist for this visit
    const existingStockMovements = visit.orders.length > 0 ? await prisma.stockMovement.findMany({
      where: {
        orderId: { in: visit.orders.map(order => order.id) }
      },
      select: { id: true, orderId: true }
    }) : [];

    const hasExistingStockMovements = existingStockMovements.length > 0;

    // Use transaction for all database operations
    const result = await prisma.$transaction(async (tx) => {
      let movementsData = [];
      let totalConsumptionCost = 0;
      let missingIngredients = [];
      let insufficientStockItems = [];

      // Handle stock movement creation if conditions are met
      if (restaurantSettings?.trackIngredients === true && 
          !hasExistingStockMovements && 
          visit.orders.length > 0) {
        
        console.log(`Creating stock movements for visit #${visitId}`);

        // Process all orders in the visit
        for (const order of visit.orders) {
          let orderIngredientCost = 0;

          for (const item of order.items) {
            let itemMissingIngredients = [];
            let itemInsufficientStock = [];

            // Process main dish recipe items
            const dishRecipeItems = item.dish.recipeItems;
            if (dishRecipeItems && dishRecipeItems.length > 0) {
              for (const recipe of dishRecipeItems) {
                const ingredient = recipe.ingredient;
                if (!ingredient) {
                  console.warn(`Ingredient ${recipe.ingredientId} not found for dish ${item.dish.name}, skipping`);
                  itemMissingIngredients.push(`Ingredient for ${item.dish.name}`);
                  continue;
                }

                const previousStock = ingredient.currentStock;
                const consumedQtyInBaseUnits = recipe.quantity * item.quantity;
                
                // Check stock but don't block
                if (previousStock < consumedQtyInBaseUnits) {
                  const warning = `${ingredient.name} for ${item.dish.name}: has ${previousStock}, needs ${consumedQtyInBaseUnits}`;
                  console.warn(`Insufficient stock: ${warning}`);
                  itemInsufficientStock.push(warning);
                }

                const consumptionCost = consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
                totalConsumptionCost += consumptionCost;
                orderIngredientCost += consumptionCost;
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
                      console.warn(`Ingredient ${modifierRecipe.ingredientId} not found for modifier option ${modifierOption.name}, skipping`);
                      itemMissingIngredients.push(`Ingredient for modifier ${modifierOption.name}`);
                      continue;
                    }

                    const previousStock = ingredient.currentStock;
                    const consumedQtyInBaseUnits = modifierRecipe.quantity * item.quantity;
                    
                    if (previousStock < consumedQtyInBaseUnits) {
                      const warning = `${ingredient.name} for modifier ${modifierOption.name}: has ${previousStock}, needs ${consumedQtyInBaseUnits}`;
                      console.warn(`Insufficient stock: ${warning}`);
                      itemInsufficientStock.push(warning);
                    }

                    const consumptionCost = consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
                    totalConsumptionCost += consumptionCost;
                    orderIngredientCost += consumptionCost;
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

            // NEW: Process add-on recipe items
            if (item.addOns && item.addOns.length > 0) {
              for (const addOnItem of item.addOns) {
                const addOn = addOnItem.addOn;
                const addOnRecipes = addOn.AddOnRecipe;

                if (addOnRecipes && addOnRecipes.length > 0) {
                  for (const addOnRecipe of addOnRecipes) {
                    const ingredient = addOnRecipe.ingredient;
                    if (!ingredient) {
                      console.warn(`Ingredient ${addOnRecipe.ingredientId} not found for add-on ${addOn.name}, skipping`);
                      itemMissingIngredients.push(`Ingredient for add-on ${addOn.name}`);
                      continue;
                    }

                    const previousStock = ingredient.currentStock;
                    const consumedQtyInBaseUnits = addOnRecipe.quantity * item.quantity;
                    
                    if (previousStock < consumedQtyInBaseUnits) {
                      const warning = `${ingredient.name} for add-on ${addOn.name}: has ${previousStock}, needs ${consumedQtyInBaseUnits}`;
                      console.warn(`Insufficient stock: ${warning}`);
                      itemInsufficientStock.push(warning);
                    }

                    const consumptionCost = consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
                    totalConsumptionCost += consumptionCost;
                    orderIngredientCost += consumptionCost;
                    const newStock = previousStock - consumedQtyInBaseUnits;

                    // Update ingredient stock
                    await tx.ingredient.update({
                      where: { id: addOnRecipe.ingredientId },
                      data: { currentStock: newStock },
                    });

                    // Prepare movement entry for add-on recipe
                    movementsData.push({
                      movementType: "CONSUMPTION",
                      restaurantId: session.user.restaurantId,
                      ingredientId: addOnRecipe.ingredientId,
                      unitId: ingredient.unitId,
                      quantity: consumedQtyInBaseUnits,
                      previousStock,
                      newStock,
                      cost: consumptionCost,
                      orderId: order.id,
                      userId: order.user?.id || session.user.id,
                      notes: `Consumed for ${item.quantity}x ${addOn.name} add-on (${addOnRecipe.quantity} ${ingredient.unit.symbol} per add-on) with ${item.dish.name} - Visit #${visitId}`,
                    });

                    console.log(`Add-on recipe: ${consumedQtyInBaseUnits} ${ingredient.unit.symbol} of ${ingredient.name} for add-on ${addOn.name} - ${consumptionCost.toFixed(2)} ETB`);
                  }
                }
              }
            }

            // Collect missing ingredients and insufficient stock
            if (itemMissingIngredients.length > 0) {
              missingIngredients.push(...itemMissingIngredients.map(ing => `${ing} in ${item.dish.name}`));
            }
            if (itemInsufficientStock.length > 0) {
              insufficientStockItems.push(...itemInsufficientStock.map(stock => `${stock} in ${item.dish.name}`));
            }
          }

          // Log profitability analysis for each order
          const orderTotal = order.totalAmount || 0;
          const profitAfterIngredients = orderTotal - orderIngredientCost;
          const profitMargin = orderTotal > 0 ? (profitAfterIngredients / orderTotal) * 100 : 0;

          console.log(`Order #${order.id} profitability: ${profitMargin.toFixed(1)}% (Revenue: ${orderTotal} ETB, Ingredients: ${orderIngredientCost.toFixed(2)} ETB)`);
        }

        // Record all stock movements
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

      // Update orders to completed status
      if (visit.orders.length > 0) {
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
            where: { status: { not: "cancelled" } },
            include: {
              items: {
                where: { isVoided: false }
              }
            }
          },
        },
      });

      // Free the table if it exists
      if (visit.table) {
        await tx.table.update({
          where: { id: visit.table.id },
          data: { status: "available" },
        });
      }

      // Prepare warnings
      const warnings = [];
      if (missingIngredients.length > 0) {
        warnings.push(`Missing recipe ingredients: ${missingIngredients.join(', ')}`);
      }
      if (insufficientStockItems.length > 0) {
        warnings.push(`Low stock items: ${insufficientStockItems.join(', ')}`);
      }

      return {
        visit: updatedVisit,
        stockMovementsCreated: !hasExistingStockMovements && restaurantSettings?.trackIngredients === true,
        movementsCount: movementsData.length,
        warnings: warnings.length > 0 ? warnings : null
      };
    });

    // Build response with warnings if any
    const response = { 
      success: true, 
      visit: result.visit,
      stockMovementsCreated: result.stockMovementsCreated,
      movementsCount: result.movementsCount
    };

    if (result.warnings) {
      response.warnings = result.warnings;
    }

    return NextResponse.json(response, { status: 200 });

  } catch (error) {
    console.error("Visit complete error:", error);
    
    // Handle specific Prisma errors
    if (error.code === 'P2025') {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }
    
    if (error.message?.includes("already closed") || error.message?.includes("must be marked as paid")) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    // Handle insufficient stock error
    if (error.message?.includes("Insufficient stock")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}