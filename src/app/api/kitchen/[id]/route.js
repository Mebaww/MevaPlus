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
              include: { recipeItems: true },
            },
            modifierSelections: {
              include: {
                modifierOption: true,
                modifierGroup: true,
              },
            },
            addOns: true,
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
      // Update order status with proper recipe item includes including modifier recipes
      const order = await tx.order.update({
        where: { id: orderId },
        data: { status },
        include: {
          items: {
            include: {
              dish: {
                include: {
                  recipeItems: {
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

        for (const item of order.items) {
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
                  `Ingredient ${recipe.ingredientId} not found, skipping`
                );
                continue;
              }

              const previousStock = ingredient.currentStock;
              const consumedQtyInBaseUnits = recipe.quantity * item.quantity;
              const consumptionCost =
                consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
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
            }
          } else {
            // Dish has no recipe items - create movement without cost
            console.log(
              `Dish ${item.dish.name} has no recipe, skipping stock deduction`
            );
            movementsData.push({
              movementType: "CONSUMPTION",
              restaurantId,
              dishId: item.dish.id,
              ingredientId: null,
              unitId: null,
              quantity: item.quantity,
              previousStock: 0,
              newStock: 0,
              cost: 0,
              orderId: order.id,
              userId: order.user.id,
              notes: `No recipe defined for ${item.dish.name}`,
            });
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
                      `Ingredient ${modifierRecipe.ingredientId} not found for modifier option, skipping`
                    );
                    continue;
                  }

                  const previousStock = ingredient.currentStock;
                  const consumedQtyInBaseUnits =
                    modifierRecipe.quantity * item.quantity;
                  const consumptionCost =
                    consumedQtyInBaseUnits * (ingredient.costPerUnit || 0);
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
                }
              }
            }
          }
        }

        // Record all stock movements (both dish and modifier recipes)
        if (movementsData.length > 0) {
          await tx.stockMovement.createMany({ data: movementsData });

          console.log(
            `Created ${movementsData.length} stock movements for order #${order.id}, total ingredient cost: ${totalConsumptionCost.toFixed(2)} ETB`
          );

          // Log profitability analysis including modifier costs
          const orderTotal = order.totalAmount || 0;
          const profitAfterIngredients = orderTotal - totalConsumptionCost;
          const profitMargin =
            orderTotal > 0 ? (profitAfterIngredients / orderTotal) * 100 : 0;

          console.log(
            `Order #${order.id} profitability: ${profitMargin.toFixed(1)}% (Revenue: ${orderTotal} ETB, Ingredients: ${totalConsumptionCost.toFixed(2)} ETB)`
          );
        }
      }

      return order;
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to update order status", error);

    // Provide specific error for insufficient stock
    if (error.message.includes("Insufficient stock")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
