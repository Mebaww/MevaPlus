import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PUT(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { error: "Purchase order ID is required" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { supplierId, orderNotes, taxRate = 0.15, purchases } = body;

    // Validate required fields
    if (!purchases || !Array.isArray(purchases) || purchases.length === 0) {
      return NextResponse.json(
        { error: "At least one purchase item is required" },
        { status: 400 }
      );
    }

    // Validate purchase items
    for (const purchase of purchases) {
      if (!purchase.quantity || !purchase.unitId || !purchase.unitCost) {
        return NextResponse.json(
          {
            error: "Each purchase item must have quantity, unit, and unit cost",
          },
          { status: 400 }
        );
      }
    }

    // Start a transaction to update both purchase order and items
    const updatedPurchase = await prisma.$transaction(async (tx) => {
      // Verify purchase order exists and belongs to restaurant
      const existingOrder = await tx.purchaseOrder.findFirst({
        where: {
          id: parseInt(id),
          restaurantId,
        },
        include: {
          items: {
            where: { isDeleted: false },
            include: {
              ingredient: true,
              unit: true,
            },
          },
        },
      });

      if (!existingOrder) {
        throw new Error("Purchase order not found");
      }

      // Prepare update data for purchase order
      const updateData = {
        notes: orderNotes || "Direct purchase receive",
        taxRate: parseFloat(taxRate),
      };

      // Only connect supplier if provided and valid
      if (supplierId) {
        const supplier = await tx.supplier.findFirst({
          where: {
            id: parseInt(supplierId),
            restaurantId,
            isDeleted: false,
          },
        });

        if (!supplier) {
          throw new Error("Supplier not found");
        }

        updateData.supplier = {
          connect: { id: parseInt(supplierId) },
        };
      }

      // Update the main purchase order first
      const purchaseOrder = await tx.purchaseOrder.update({
        where: {
          id: parseInt(id),
          restaurantId,
        },
        data: updateData,
        include: {
          supplier: true,
        },
      });

      // Get existing items to track changes for stock movements
      const existingItems = existingOrder.items;

      // Update or create purchase items
      const purchaseItems = await Promise.all(
        purchases.map(async (purchase, index) => {
          let ingredientId = purchase.ingredientId;

          // If creating a new ingredient
          if (!ingredientId && purchase.ingredientName) {
            const newIngredient = await tx.ingredient.create({
              data: {
                name: purchase.ingredientName,
                category: purchase.category || "General",
                description: purchase.description || "",
                minStock: purchase.minStock ? parseInt(purchase.minStock) : 0,
                trackExpiry: purchase.trackExpiry || false,
                restaurantId,
                currentStock: 0,
                unitId: parseInt(purchase.unitId),
                costPerUnit: parseFloat(purchase.unitCost),
              },
            });
            ingredientId = newIngredient.id;
          }

          // Validate ingredient exists if using existing
          if (ingredientId && !purchase.ingredientName) {
            const existingIngredient = await tx.ingredient.findFirst({
              where: {
                id: parseInt(ingredientId),
                restaurantId,
                isDeleted: false,
              },
            });

            if (!existingIngredient) {
              throw new Error(`Ingredient with ID ${ingredientId} not found`);
            }
          }

          const quantity = parseFloat(purchase.quantity);
          const unitCost = parseFloat(purchase.unitCost);
          const totalCost = quantity * unitCost;

          // Find if this item already exists
          const existingItem = existingItems.find(
            (item) => item.ingredientId === parseInt(ingredientId)
          );

          let purchaseItem;

          if (existingItem) {
            // UPDATE existing item
            purchaseItem = await tx.purchaseItem.update({
              where: {
                id: existingItem.id,
              },
              data: {
                orderQuantity: quantity,
                receivedQuantity: quantity,
                unitCost: unitCost,
                totalCost: totalCost,
                unitId: parseInt(purchase.unitId),
              },
              include: {
                ingredient: true,
                unit: true,
              },
            });

            // Calculate stock difference for movement
            if (ingredientId && existingItem.ingredient) {
              const stockDifference = quantity - existingItem.orderQuantity;

              if (stockDifference !== 0) {
                const ingredient = await tx.ingredient.findFirst({
                  where: { id: parseInt(ingredientId), restaurantId },
                });

                if (ingredient) {
                  const newStock = ingredient.currentStock + stockDifference;

                  await tx.stockMovement.create({
                    data: {
                      ingredientId: parseInt(ingredientId),
                      movementType: "PURCHASE",
                      quantity: stockDifference,
                      unitId: parseInt(purchase.unitId),
                      purchaseItemId: purchaseItem.id,
                      userId: session.user.id,
                      previousStock: ingredient.currentStock,
                      newStock: newStock,
                      cost: totalCost - existingItem.totalCost,
                      notes: `Updated purchase order ${existingOrder.orderNumber}`,
                      movementDate: new Date(),
                      restaurantId,
                    },
                  });

                  // Update ingredient stock
                  await tx.ingredient.update({
                    where: { id: parseInt(ingredientId) },
                    data: {
                      currentStock: newStock,
                      costPerUnit: unitCost,
                    },
                  });

                  // Handle stock alerts
                  await updateStockAlerts(
                    tx,
                    ingredient,
                    newStock,
                    restaurantId,
                    session.user.id
                  );
                }
              }
            }
          } else {
            // CREATE new item (only if it doesn't exist)
            purchaseItem = await tx.purchaseItem.create({
              data: {
                purchaseOrderId: parseInt(id),
                ingredientId: ingredientId ? parseInt(ingredientId) : null,
                orderQuantity: quantity,
                receivedQuantity: quantity,
                unitCost: unitCost,
                totalCost: totalCost,
                unitId: parseInt(purchase.unitId),
                restaurantId,
              },
              include: {
                ingredient: true,
                unit: true,
              },
            });

            // Create stock movement for new item
            if (ingredientId) {
              const ingredient = await tx.ingredient.findFirst({
                where: { id: parseInt(ingredientId), restaurantId },
              });

              if (ingredient) {
                const newStock = ingredient.currentStock + quantity;

                await tx.stockMovement.create({
                  data: {
                    ingredientId: parseInt(ingredientId),
                    movementType: "PURCHASE",
                    quantity: quantity,
                    unitId: parseInt(purchase.unitId),
                    purchaseItemId: purchaseItem.id,
                    userId: session.user.id,
                    previousStock: ingredient.currentStock,
                    newStock: newStock,
                    cost: totalCost,
                    notes: `Purchase order ${existingOrder.orderNumber}`,
                    movementDate: new Date(),
                    restaurantId,
                  },
                });

                // Update ingredient stock
                await tx.ingredient.update({
                  where: { id: parseInt(ingredientId) },
                  data: {
                    currentStock: newStock,
                    costPerUnit: unitCost,
                  },
                });

                // Handle stock alerts
                await updateStockAlerts(
                  tx,
                  ingredient,
                  newStock,
                  restaurantId,
                  session.user.id
                );
              }
            }
          }

          return purchaseItem;
        })
      );

      // Soft delete items that are no longer in the purchase list
      const updatedIngredientIds = purchases
        .map((p) => p.ingredientId)
        .filter((id) => id)
        .map((id) => parseInt(id));

      await tx.purchaseItem.updateMany({
        where: {
          purchaseOrderId: parseInt(id),
          ingredientId: {
            notIn: updatedIngredientIds,
          },
          isDeleted: false,
        },
        data: { isDeleted: true },
      });

      // Recalculate total amounts
      const totalAmount = purchaseItems.reduce(
        (sum, item) => sum + item.totalCost,
        0
      );
      const taxAmount = totalAmount * parseFloat(taxRate);
      const finalAmount = totalAmount + taxAmount;

      // Update purchase order with new amounts
      const updatedOrder = await tx.purchaseOrder.update({
        where: { id: parseInt(id) },
        data: {
          totalAmount,
          taxAmount,
          finalAmount,
          status: "RECEIVED",
          receivedDate: new Date(),
        },
        include: {
          supplier: true,
          items: {
            include: {
              ingredient: true,
              unit: true,
            },
            where: { isDeleted: false },
          },
        },
      });

      return updatedOrder;
    });

    return NextResponse.json({
      success: true,
      message: "Purchase order updated successfully",
      data: updatedPurchase,
    });
  } catch (error) {
    console.error("Error updating purchase order:", error);

    if (error.message.includes("not found")) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
        },
        { status: 404 }
      );
    }

    if (
      error.message.includes("required") ||
      error.message.includes("must have")
    ) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to update purchase order",
        message: error.message,
      },
      { status: 500 }
    );
  }
}

// Helper function to update stock alerts
async function updateStockAlerts(
  tx,
  ingredient,
  newStock,
  restaurantId,
  userId
) {
  if (newStock <= ingredient.minStock) {
    // Check if alert already exists
    const existingAlert = await tx.stockAlert.findFirst({
      where: {
        ingredientId: ingredient.id,
        alertType: "LOW_STOCK",
        isResolved: false,
        restaurantId,
      },
    });

    if (existingAlert) {
      // Update existing alert
      await tx.stockAlert.update({
        where: { id: existingAlert.id },
        data: {
          currentValue: newStock,
          message: `Low stock alert for ${ingredient.name}. Current: ${newStock}, Minimum: ${ingredient.minStock}`,
        },
      });
    } else {
      // Create new alert
      await tx.stockAlert.create({
        data: {
          ingredientId: ingredient.id,
          alertType: "LOW_STOCK",
          currentValue: newStock,
          thresholdValue: ingredient.minStock,
          message: `Low stock alert for ${ingredient.name}. Current: ${newStock}, Minimum: ${ingredient.minStock}`,
          restaurantId,
        },
      });
    }
  } else {
    // Resolve any existing low stock alerts
    await tx.stockAlert.updateMany({
      where: {
        ingredientId: ingredient.id,
        alertType: "LOW_STOCK",
        isResolved: false,
        restaurantId,
      },
      data: {
        isResolved: true,
        resolvedAt: new Date(),
        resolvedById: userId,
      },
    });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    // AWAIT THE PARAMS
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { error: "Purchase order ID is required" },
        { status: 400 }
      );
    }

    // Verify purchase order exists before deletion
    const existingOrder = await prisma.purchaseOrder.findFirst({
      where: {
        id: parseInt(id),
        restaurantId,
      },
      include: {
        items: {
          where: { isDeleted: false },
          include: {
            ingredient: true,
          },
        },
      },
    });

    if (!existingOrder) {
      return NextResponse.json(
        { error: "Purchase order not found" },
        { status: 404 }
      );
    }

    // Check if order is already received (we might want to prevent deletion of received orders)
    if (
      existingOrder.status === "RECEIVED" &&
      session?.user?.role !== "owner"
    ) {
      return NextResponse.json(
        { error: "Cannot delete a received purchase order" },
        { status: 400 }
      );
    }

    // Soft delete the purchase order and its related items
    const deletedPurchase = await prisma.$transaction(async (tx) => {
      // Mark purchase items as deleted
      await tx.purchaseItem.updateMany({
        where: {
          purchaseOrderId: parseInt(id),
        },
        data: { isDeleted: true },
      });

      // Mark the purchase order as deleted
      return await tx.purchaseOrder.update({
        where: {
          id: parseInt(id),
        },
        data: { isDeleted: true },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Purchase order deleted successfully",
      data: deletedPurchase,
    });
  } catch (error) {
    console.error("Error deleting purchase order:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete purchase order",
        message: error.message,
      },
      { status: 500 }
    );
  }
}
