import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["cashier", "owner", "manager", "waiter", "kitchen"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const kitchenOrders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: { in: ["ordered", "preparing", "ready"] },
      },
      include: {
        items: {
          include: {
            dish: {
              include: { 
                recipeItems: {
                  where: { isDeleted: false }
                } 
              },
            },
            modifierSelections: {
              include: {
                modifierOption: {
                  include: {
                    ModifierOptionRecipe: {
                      where: { isDeleted: false }
                    }
                  }
                },
                modifierGroup: true,
              },
            },
            addOns: {
              include: {
                addOn: {
                  include: {
                    AddOnRecipe: {
                      where: { isDeleted: false }
                    }
                  }
                }
              }
            },
          },
        },
        table: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(kitchenOrders);
  } catch (error) {
    console.error("GET /api/kitchen error:", error);
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 }
    );
  }
}

export async function PATCH(request, context) {
  const params = await context.params;
  const orderId = parseInt(params.id);

  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["cashier", "owner", "manager", "waiter", "kitchen"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { status } = await request.json();
  if (!["preparing", "ready"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Update order status with proper recipe item includes
      const order = await tx.order.update({
        where: { id: orderId },
        data: { status },
        include: {
          items: {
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
              addOns: {
                include: {
                  addOn: {
                    include: {
                      AddOnRecipe: { // Fixed: Changed from recipeItems to AddOnRecipe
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
      });

      const restaurantSettings = await tx.restaurantSettings.findUnique({
        where: { restaurantId },
      });

      // Handle stock only if marking as "ready" and ingredient tracking is enabled
      if (restaurantSettings?.trackIngredients === true && status === "ready") {
        const movementsData = [];
        let totalConsumptionCost = 0;
        let missingIngredients = [];
        let insufficientStockItems = [];

        for (const item of order.items) {
          let itemHasValidRecipes = false;
          let itemMissingIngredients = [];
          let itemInsufficientStock = [];

          // Process main dish recipe items
          const dishRecipeItems = item.dish.recipeItems;
          if (dishRecipeItems && dishRecipeItems.length > 0) {
            for (const recipe of dishRecipeItems) {
              // Get ingredient with its base unit
              const ingredient = await tx.ingredient.findUnique({
                where: { id: recipe.ingredientId },
                include: { unit: true },
              });

              if (!ingredient) {
                console.warn(
                  `Ingredient ${recipe.ingredientId} not found for dish ${item.dish.name}, skipping`
                );
                itemMissingIngredients.push(`Ingredient for ${item.dish.name}`);
                continue;
              }

              const previousStock = ingredient.currentStock;
              const consumedQtyInBaseUnits = recipe.quantity * item.quantity;
              
              // Check stock but don't block order
              if (previousStock < consumedQtyInBaseUnits) {
                const warning = `${ingredient.name} for ${item.dish.name}: has ${previousStock}, needs ${consumedQtyInBaseUnits}`;
                console.warn(`Insufficient stock: ${warning}`);
                itemInsufficientStock.push(warning);
              }

              const consumptionCost = consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
              totalConsumptionCost += consumptionCost;
              const newStock = previousStock - consumedQtyInBaseUnits;

              // Update ingredient stock (can go negative)
              await tx.ingredient.update({
                where: { id: recipe.ingredientId },
                data: { currentStock: newStock },
              });

              // Prepare movement entry for dish recipe (without dishId)
              movementsData.push({
                movementType: "CONSUMPTION",
                restaurantId,
                ingredientId: recipe.ingredientId,
                unitId: ingredient.unitId,
                quantity: consumedQtyInBaseUnits,
                previousStock,
                newStock,
                cost: consumptionCost,
                orderId: order.id,
                userId: order.user.id,
                notes: `Consumed for ${item.quantity}x ${item.dish.name} (${recipe.quantity} ${ingredient.unit.symbol} per dish)`,
              });

              console.log(
                `Dish recipe: ${consumedQtyInBaseUnits} ${ingredient.unit.symbol} of ${ingredient.name} for ${consumptionCost.toFixed(2)} ETB`
              );
              itemHasValidRecipes = true;
            }
          }

          // Process modifier option recipe items
          if (item.modifierSelections && item.modifierSelections.length > 0) {
            for (const modifierSelection of item.modifierSelections) {
              const modifierOption = modifierSelection.modifierOption;
              const modifierRecipes = modifierOption.ModifierOptionRecipe;

              if (modifierRecipes && modifierRecipes.length > 0) {
                for (const modifierRecipe of modifierRecipes) {
                  // Get ingredient with its base unit for modifier recipe
                  const ingredient = await tx.ingredient.findUnique({
                    where: { id: modifierRecipe.ingredientId },
                    include: { unit: true },
                  });

                  if (!ingredient) {
                    console.warn(
                      `Ingredient ${modifierRecipe.ingredientId} not found for modifier option ${modifierOption.name}, skipping`
                    );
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
                  const newStock = previousStock - consumedQtyInBaseUnits;

                  // Update ingredient stock (can go negative)
                  await tx.ingredient.update({
                    where: { id: modifierRecipe.ingredientId },
                    data: { currentStock: newStock },
                  });

                  // Prepare movement entry for modifier option recipe
                  movementsData.push({
                    movementType: "CONSUMPTION",
                    restaurantId,
                    ingredientId: modifierRecipe.ingredientId,
                    unitId: ingredient.unitId,
                    quantity: consumedQtyInBaseUnits,
                    previousStock,
                    newStock,
                    cost: consumptionCost,
                    orderId: order.id,
                    userId: order.user.id,
                    notes: `Consumed for ${item.quantity}x ${modifierOption.name} modifier (${modifierRecipe.quantity} ${ingredient.unit.symbol} per option) with ${item.dish.name}`,
                  });

                  console.log(
                    `Modifier recipe: ${consumedQtyInBaseUnits} ${ingredient.unit.symbol} of ${ingredient.name} for modifier ${modifierOption.name} - ${consumptionCost.toFixed(2)} ETB`
                  );
                  itemHasValidRecipes = true;
                }
              }
            }
          }

          // Process add-on recipe items
          if (item.addOns && item.addOns.length > 0) {
            for (const addOnItem of item.addOns) {
              const addOn = addOnItem.addOn;
              const addOnRecipes = addOn.AddOnRecipe; // Fixed: Changed from recipeItems to AddOnRecipe

              if (addOnRecipes && addOnRecipes.length > 0) {
                for (const addOnRecipe of addOnRecipes) {
                  // Get ingredient with its base unit for add-on recipe
                  const ingredient = await tx.ingredient.findUnique({
                    where: { id: addOnRecipe.ingredientId },
                    include: { unit: true },
                  });

                  if (!ingredient) {
                    console.warn(
                      `Ingredient ${addOnRecipe.ingredientId} not found for add-on ${addOn.name}, skipping`
                    );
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
                  const newStock = previousStock - consumedQtyInBaseUnits;

                  // Update ingredient stock (can go negative)
                  await tx.ingredient.update({
                    where: { id: addOnRecipe.ingredientId },
                    data: { currentStock: newStock },
                  });

                  // Prepare movement entry for add-on recipe
                  movementsData.push({
                    movementType: "CONSUMPTION",
                    restaurantId,
                    ingredientId: addOnRecipe.ingredientId,
                    unitId: ingredient.unitId,
                    quantity: consumedQtyInBaseUnits,
                    previousStock,
                    newStock,
                    cost: consumptionCost,
                    orderId: order.id,
                    userId: order.user.id,
                    notes: `Consumed for ${item.quantity}x ${addOn.name} add-on (${addOnRecipe.quantity} ${ingredient.unit.symbol} per add-on) with ${item.dish.name}`,
                  });

                  console.log(
                    `Add-on recipe: ${consumedQtyInBaseUnits} ${ingredient.unit.symbol} of ${ingredient.name} for add-on ${addOn.name} - ${consumptionCost.toFixed(2)} ETB`
                  );
                  itemHasValidRecipes = true;
                }
              }
            }
          }

          // If dish has no recipes but has modifiers/add-ons with recipes, it's still valid
          if (!itemHasValidRecipes && 
              (item.modifierSelections?.some(ms => ms.modifierOption.ModifierOptionRecipe?.length > 0) ||
               item.addOns?.some(ao => ao.addOn.AddOnRecipe?.length > 0))) {
            itemHasValidRecipes = true;
          }

          if (!itemHasValidRecipes) {
            console.log(
              `Dish ${item.dish.name} has no recipe items, skipping stock deduction`
            );
            missingIngredients.push(`${item.dish.name} (no recipe defined)`);
          }

          // Collect missing ingredients and insufficient stock for this item
          if (itemMissingIngredients.length > 0) {
            missingIngredients.push(...itemMissingIngredients.map(ing => `${ing} in ${item.dish.name}`));
          }
          if (itemInsufficientStock.length > 0) {
            insufficientStockItems.push(...itemInsufficientStock.map(stock => `${stock} in ${item.dish.name}`));
          }
        }

        // Record all stock movements (only valid ones without dishId)
        if (movementsData.length > 0) {
          await tx.stockMovement.createMany({ 
            data: movementsData.map(movement => {
              // Remove any dishId if it exists (shouldn't, but just in case)
              const { dishId, ...cleanMovement } = movement;
              return cleanMovement;
            })
          });

          console.log(
            `Created ${movementsData.length} stock movements for order #${order.id}, total ingredient cost: ${totalConsumptionCost.toFixed(2)} ETB`
          );

          // Log profitability analysis
          const orderTotal = order.totalAmount || 0;
          const profitAfterIngredients = orderTotal - totalConsumptionCost;
          const profitMargin = orderTotal > 0 ? (profitAfterIngredients / orderTotal) * 100 : 0;

          console.log(
            `Order #${order.id} profitability: ${profitMargin.toFixed(1)}% (Revenue: ${orderTotal} ETB, Ingredients: ${totalConsumptionCost.toFixed(2)} ETB)`
          );
        } else {
          console.log(`No stock movements created for order #${order.id} - no valid recipes found`);
        }

        // Return warnings if there were issues
        const warnings = [];
        if (missingIngredients.length > 0) {
          warnings.push(`Missing recipe ingredients: ${missingIngredients.join(', ')}`);
        }
        if (insufficientStockItems.length > 0) {
          warnings.push(`Low stock items: ${insufficientStockItems.join(', ')}`);
        }

        return { 
          order, 
          stockMovementsCreated: movementsData.length > 0,
          movementsCount: movementsData.length,
          warnings: warnings.length > 0 ? warnings : null
        };
      } else {
        console.log(`Skipping stock tracking - ingredient tracking disabled or status not 'ready'`);
        return { order, stockMovementsCreated: false, movementsCount: 0, warnings: null };
      }
    });

    // Include warnings in response if any
    const response = { 
      success: true, 
      order: result.order,
      stockMovementsCreated: result.stockMovementsCreated,
      movementsCount: result.movementsCount
    };

    if (result.warnings) {
      response.warnings = result.warnings;
    }

    return NextResponse.json(response);

  } catch (error) {
    console.error("Failed to update order status", error);

    // Handle specific Prisma validation errors
    if (error.code === 'P2009' || error.name === 'PrismaClientValidationError') {
      console.error("Validation error in stock movement creation:", error.message);
      return NextResponse.json(
        { 
          error: "Failed to update stock movements due to data validation error",
          details: "Check that all required fields are present and correct"
        },
        { status: 400 }
      );
    }

    // Don't block orders for stock issues - just log them
    if (error.message.includes("Insufficient stock")) {
      console.warn("Stock issue detected but order will proceed:", error.message);
      // You might want to return a success response with a warning instead
    }

    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}