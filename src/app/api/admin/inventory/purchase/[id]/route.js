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
    const {
      supplierId,
      orderNotes,
      taxRate = 0.15,
      ingredientPurchases = [],
      assetPurchases = [],
    } = body;

    // Validate that we have at least one purchase item
    if (ingredientPurchases.length === 0 && assetPurchases.length === 0) {
      return NextResponse.json(
        { error: "At least one purchase item is required" },
        { status: 400 }
      );
    }

    // Validate ingredient purchases
    for (const purchase of ingredientPurchases) {
      if (
        !purchase.quantity ||
        !purchase.unitId ||
        !purchase.unitCost ||
        !purchase.ingredientId
      ) {
        return NextResponse.json(
          {
            error:
              "Each ingredient purchase must have ingredient, quantity, unit, and unit cost",
          },
          { status: 400 }
        );
      }
    }

    // Validate asset purchases
    for (const purchase of assetPurchases) {
      if (
        !purchase.quantity ||
        !purchase.unitCost ||
        !purchase.assetId ||
        !purchase.assetType
      ) {
        return NextResponse.json(
          {
            error:
              "Each asset purchase must have asset, quantity, unit cost, and asset type",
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
          ingredientPurchases: {
            where: { isDeleted: false },
            include: {
              ingredient: true,
              unit: true,
            },
          },
          assetPurchases: {
            where: { isDeleted: false },
            include: {
              asset: true,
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
      } else {
        // Disconnect supplier if none provided
        updateData.supplier = {
          disconnect: true,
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

      let totalAmount = 0;
      const updatedIngredientPurchases = [];
      const updatedAssetPurchases = [];

      // Process ingredient purchases
      for (const purchase of ingredientPurchases) {
        const {
          ingredientId,
          quantity,
          unitId,
          unitCost,
          batchNumber,
          expiryDate,
        } = purchase;

        const receivedQuantity = parseFloat(quantity);
        const cost = parseFloat(unitCost);
        const itemTotal = receivedQuantity * cost;
        totalAmount += itemTotal;

        // Validate ingredient exists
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

        // Find if this ingredient purchase already exists
        const existingIngredientPurchase =
          existingOrder.ingredientPurchases.find(
            (item) => item.ingredientId === parseInt(ingredientId)
          );

        let ingredientPurchase;

        if (existingIngredientPurchase) {
          // UPDATE existing ingredient purchase
          ingredientPurchase = await tx.ingredientPurchase.update({
            where: {
              id: existingIngredientPurchase.id,
            },
            data: {
              orderQuantity: receivedQuantity,
              receivedQuantity: receivedQuantity,
              unitCost: cost,
              totalCost: itemTotal,
              unitId: parseInt(unitId),
              batchNumber: batchNumber || null,
              expiryDate: expiryDate ? new Date(expiryDate) : null,
            },
            include: {
              ingredient: true,
              unit: true,
            },
          });

          // Calculate stock difference for movement
          const stockDifference =
            receivedQuantity - existingIngredientPurchase.orderQuantity;

          if (stockDifference !== 0) {
            const newStock = existingIngredient.currentStock + stockDifference;

            // Create stock movement
            await tx.stockMovement.create({
              data: {
                ingredientId: parseInt(ingredientId),
                movementType: "PURCHASE",
                quantity: stockDifference,
                unitId: parseInt(unitId),
                ingredientPurchaseId: ingredientPurchase.id,
                userId: session.user.id,
                previousStock: existingIngredient.currentStock,
                newStock: newStock,
                cost: Math.abs(stockDifference * cost),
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
                costPerUnit: cost,
              },
            });

            // Handle stock alerts
            await updateStockAlerts(
              tx,
              existingIngredient,
              newStock,
              restaurantId,
              session.user.id
            );
          }
        } else {
          // CREATE new ingredient purchase
          ingredientPurchase = await tx.ingredientPurchase.create({
            data: {
              purchaseOrderId: parseInt(id),
              ingredientId: parseInt(ingredientId),
              orderQuantity: receivedQuantity,
              receivedQuantity: receivedQuantity,
              unitCost: cost,
              totalCost: itemTotal,
              unitId: parseInt(unitId),
              batchNumber: batchNumber || null,
              expiryDate: expiryDate ? new Date(expiryDate) : null,
              restaurantId,
            },
            include: {
              ingredient: true,
              unit: true,
            },
          });

          // Create stock movement for new item
          const newStock = existingIngredient.currentStock + receivedQuantity;

          await tx.stockMovement.create({
            data: {
              ingredientId: parseInt(ingredientId),
              movementType: "PURCHASE",
              quantity: receivedQuantity,
              unitId: parseInt(unitId),
              ingredientPurchaseId: ingredientPurchase.id,
              userId: session.user.id,
              previousStock: existingIngredient.currentStock,
              newStock: newStock,
              cost: itemTotal,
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
              costPerUnit: cost,
            },
          });

          // Handle stock alerts
          await updateStockAlerts(
            tx,
            existingIngredient,
            newStock,
            restaurantId,
            session.user.id
          );
        }

        updatedIngredientPurchases.push(ingredientPurchase);
      }

      // Process asset purchases
      for (const purchase of assetPurchases) {
        const {
          assetId,
          quantity,
          unitCost,
          serialNumber,
          assetType,
          warrantyUntil,
          location,
          notes,
        } = purchase;

        const orderQuantity = parseInt(quantity);
        const cost = parseFloat(unitCost);
        const itemTotal = orderQuantity * cost;
        totalAmount += itemTotal;

        // Validate asset exists
        const existingAsset = await tx.asset.findFirst({
          where: {
            id: parseInt(assetId),
            restaurantId,
            isDeleted: false,
          },
        });

        if (!existingAsset) {
          throw new Error(`Asset with ID ${assetId} not found`);
        }

        // Find if this asset purchase already exists
        const existingAssetPurchase = existingOrder.assetPurchases.find(
          (item) => item.assetId === parseInt(assetId)
        );

        let assetPurchase;

        if (existingAssetPurchase) {
          // UPDATE existing asset purchase
          assetPurchase = await tx.assetPurchase.update({
            where: {
              id: existingAssetPurchase.id,
            },
            data: {
              orderQuantity: orderQuantity,
              unitCost: cost,
              totalCost: itemTotal,

              serialNumber: serialNumber || null,
              warrantyUntil: warrantyUntil ? new Date(warrantyUntil) : null,
              location: location || null,
             
            },
            include: {
              asset: true,
            },
          });

          // Calculate quantity difference
          const quantityDifference =
            orderQuantity - existingAssetPurchase.orderQuantity;

          if (quantityDifference !== 0) {
            // Update asset quantity
            await tx.asset.update({
              where: { id: parseInt(assetId) },
              data: {
                quantity: { increment: quantityDifference },
                purchaseCost: cost,
              },
            });

            // Create asset movement for quantity change
            await tx.assetMovement.create({
              data: {
                assetId: parseInt(assetId),
                fromLocation: existingAssetPurchase.location,
                toLocation:
                  location || existingAssetPurchase.location || "Storage",
                reason: `Updated purchase order ${existingOrder.orderNumber}`,
                movedBy: session.user.id,
                movedAt: new Date(),
                assetPurchaseId: assetPurchase.id,
                restaurantId,
              },
            });
          }
        } else {
          // CREATE new asset purchase
          assetPurchase = await tx.assetPurchase.create({
            data: {
              purchaseOrderId: parseInt(id),
              assetId: parseInt(assetId),
              orderQuantity: orderQuantity,
              unitCost: cost,
              totalCost: itemTotal,
              serialNumber: serialNumber || null,
              warrantyUntil: warrantyUntil ? new Date(warrantyUntil) : null,
              location: location || null,
              restaurantId,
            },
            include: {
              asset: true,
            },
          });

          // Update asset quantity
          await tx.asset.update({
            where: { id: parseInt(assetId) },
            data: {
              quantity: { increment: orderQuantity },
              purchaseCost: cost,
              purchaseDate: new Date(),
              status: "ACTIVE",
            },
          });

          // Create asset movement
          await tx.assetMovement.create({
            data: {
              assetId: parseInt(assetId),
              fromLocation: null, // New purchase, no previous location
              toLocation: location || "Storage",
              reason: `Purchase received from ${existingOrder.orderNumber}`,
              movedBy: session.user.id,
              movedAt: new Date(),
              assetPurchaseId: assetPurchase.id,
              restaurantId,
            },
          });
        }

        updatedAssetPurchases.push(assetPurchase);
      }

      // Soft delete ingredient purchases that are no longer in the list
      const updatedIngredientIds = ingredientPurchases.map((p) =>
        parseInt(p.ingredientId)
      );
      await tx.ingredientPurchase.updateMany({
        where: {
          purchaseOrderId: parseInt(id),
          ingredientId: {
            notIn: updatedIngredientIds,
          },
          isDeleted: false,
        },
        data: { isDeleted: true },
      });

      // Soft delete asset purchases that are no longer in the list
      const updatedAssetIds = assetPurchases.map((p) => parseInt(p.assetId));
      await tx.assetPurchase.updateMany({
        where: {
          purchaseOrderId: parseInt(id),
          assetId: {
            notIn: updatedAssetIds,
          },
          isDeleted: false,
        },
        data: { isDeleted: true },
      });

      // Recalculate total amounts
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
          ingredientPurchases: {
            include: {
              ingredient: true,
              unit: true,
            },
            where: { isDeleted: false },
          },
          assetPurchases: {
            include: {
              asset: true,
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
        ingredientPurchases: {
          where: { isDeleted: false },
          include: {
            ingredient: true,
          },
        },
        assetPurchases: {
          where: { isDeleted: false },
          include: {
            asset: true,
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
      // Reverse stock changes for ingredient purchases
      for (const ingredientPurchase of existingOrder.ingredientPurchases) {
        if (ingredientPurchase.ingredient) {
          const ingredient = ingredientPurchase.ingredient;
          const stockReduction = ingredientPurchase.receivedQuantity;
          const newStock = Math.max(
            0,
            ingredient.currentStock - stockReduction
          );

          // Create reverse stock movement
          await tx.stockMovement.create({
            data: {
              ingredientId: ingredient.id,
              movementType: "ADJUSTMENT",
              quantity: -stockReduction,
              unitId: ingredientPurchase.unitId,
              userId: session.user.id,
              previousStock: ingredient.currentStock,
              newStock: newStock,
              cost: 0,
              notes: `Purchase order ${existingOrder.orderNumber} deleted`,
              movementDate: new Date(),
              restaurantId,
            },
          });

          // Update ingredient stock
          await tx.ingredient.update({
            where: { id: ingredient.id },
            data: {
              currentStock: newStock,
            },
          });
        }
      }

      // Reverse quantity changes for asset purchases
      for (const assetPurchase of existingOrder.assetPurchases) {
        if (assetPurchase.asset) {
          const asset = assetPurchase.asset;
          const quantityReduction = assetPurchase.orderQuantity;
          const newQuantity = Math.max(0, asset.quantity - quantityReduction);

          // Update asset quantity
          await tx.asset.update({
            where: { id: asset.id },
            data: {
              quantity: newQuantity,
            },
          });
        }
      }

      // Mark purchase items as deleted
      await tx.ingredientPurchase.updateMany({
        where: {
          purchaseOrderId: parseInt(id),
        },
        data: { isDeleted: true },
      });

      await tx.assetPurchase.updateMany({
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
