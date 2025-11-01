import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

// Helper function to generate purchase order number with retry support
async function generateOrderNumber(restaurantId, attempt = 0) {
  const year = new Date().getFullYear();

  // Get the count of existing purchase orders for this year
  const count = await prisma.purchaseOrder.count({
    where: {
      restaurantId,
      orderDate: {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${year + 1}-01-01`),
      },
    },
  });

  // Add attempt number to ensure uniqueness across retries
  const baseNumber = count + 1 + attempt;
  return `PO-${year}-${baseNumber.toString().padStart(4, "0")}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner"];

  try {
    const data = {};

    // Fetch all purchases with both types
    data.purchases = await prisma.purchaseOrder.findMany({
      where: { restaurantId },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            contactPerson: true,
            phone: true,
          },
        },
        // Include both purchase types
        ingredientPurchases: {
          include: {
            ingredient: {
              include: {
                unit: true,
              },
            },
            unit: true,
          },
        },
        assetPurchases: {
          include: {
            asset: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
      orderBy: {
        orderDate: "desc",
      },
    });

    // Fetch suppliers
    data.suppliers = await prisma.supplier.findMany({
      where: {
        restaurantId,
        isDeleted: false,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        phone: true,
        email: true,
        address: true,
        type: true,
      },
      orderBy: { name: "asc" },
    });

    // Fetch ingredients
    data.ingredients = await prisma.ingredient.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      include: {
        unit: true,
      },
      orderBy: { name: "asc" },
    });

    // Fetch assets
    data.assets = await prisma.asset.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        description: true,
        category: true,
        assetType: true,
        serialNumber: true,
        quantity: true,
        status: true,
        location: true,
      },
      orderBy: { name: "asc" },
    });

    // Fetch units
    data.units = await prisma.unit.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        symbol: true,
        unitType: true,
        isBaseUnit: true,
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Error fetching purchase data:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch purchase data",
        message: error.message,
      },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const userId = session.user.id;
  const restaurantId = session.user.restaurantId;

  try {
    const body = await req.json();
    const {
      ingredientPurchases = [],
      assetPurchases = [],
      supplierId,
      orderNotes,
      taxRate = 0,
    } = body;

    // Only support new format - require explicit arrays
    if (ingredientPurchases.length === 0 && assetPurchases.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "At least one purchase item is required. Use 'ingredientPurchases' for ingredients or 'assetPurchases' for assets.",
        },
        { status: 400 }
      );
    }

    // Retry logic for handling duplicate order numbers
    let retryCount = 0;
    const maxRetries = 5;
    let lastError = null;

    while (retryCount < maxRetries) {
      try {
        // Generate order number with retry attempt
        const orderNumber = await generateOrderNumber(restaurantId, retryCount);

        const result = await prisma.$transaction(async (tx) => {
          let totalAmount = 0;
          const ingredientResults = [];
          const assetResults = [];

          // Calculate totals for ingredient purchases
          for (const purchase of ingredientPurchases) {
            const { quantity, unitCost } = purchase;
            const receivedQuantity = parseFloat(quantity);
            const cost = parseFloat(unitCost);
            const itemTotal = receivedQuantity * cost;
            totalAmount += itemTotal;
          }

          // Calculate totals for asset purchases
          for (const purchase of assetPurchases) {
            const { quantity, unitCost, assetType } = purchase;
            const orderQuantity = parseInt(quantity);
            const cost = parseFloat(unitCost);
            const itemTotal = orderQuantity * cost;
            totalAmount += itemTotal;
          }

          const taxAmount = totalAmount * (parseFloat(taxRate) || 0);
          const finalAmount = totalAmount + taxAmount;

          // Create purchase order with the pre-generated order number
          const purchaseOrder = await tx.purchaseOrder.create({
            data: {
              orderNumber: orderNumber,
              supplierId: supplierId ? parseInt(supplierId) : null,
              status: "RECEIVED",
              orderDate: new Date(),
              receivedDate: new Date(),
              totalAmount,
              taxRate: parseFloat(taxRate) || 0,
              taxAmount,
              finalAmount,
              userId,
              restaurantId,
              notes: orderNotes || "Direct purchase receive",
            },
          });

          // Process ingredient purchases
          for (const purchase of ingredientPurchases) {
            const {
              ingredientId,
              ingredientName,
              quantity,
              unitId,
              unitCost,
              category,
              description,
              minStock,
              trackExpiry,
              batchNumber,
              expiryDate,
              notes,
            } = purchase;

            // Validate required fields for ingredients
            if (!ingredientId && !ingredientName) {
              throw new Error(
                "Either ingredientId or ingredientName is required for ingredient purchases"
              );
            }
            if (!quantity || !unitId || !unitCost) {
              throw new Error(
                "quantity, unitId, and unitCost are required for ingredient purchases"
              );
            }

            let ingredient;

            // CASE 1: Existing ingredient
            if (ingredientId) {
              ingredient = await tx.ingredient.findFirst({
                where: {
                  id: parseInt(ingredientId),
                  restaurantId,
                  isDeleted: false,
                },
              });
              if (!ingredient) {
                throw new Error(`Ingredient with ID ${ingredientId} not found`);
              }
            }
            // CASE 2: New ingredient
            else if (ingredientName) {
              const existingIngredient = await tx.ingredient.findFirst({
                where: { name: ingredientName, restaurantId, isDeleted: false },
              });

              if (existingIngredient) {
                ingredient = existingIngredient;
              } else {
                ingredient = await tx.ingredient.create({
                  data: {
                    name: ingredientName,
                    description: description || null,
                    category: category || null,
                    restaurantId,
                    unitId: parseInt(unitId),
                    currentStock: 0,
                    minStock: minStock ? parseFloat(minStock) : 0,
                    costPerUnit: parseFloat(unitCost),
                    trackExpiry: trackExpiry || false,
                    shelfLifeDays: trackExpiry ? 30 : null,
                    stockStatus: "IN_STOCK",
                  },
                });
              }
            }

            const receivedQuantity = parseFloat(quantity);
            const cost = parseFloat(unitCost);
            const itemTotal = receivedQuantity * cost;

            // Create ingredient purchase under the same purchase order
            const ingredientPurchase = await tx.ingredientPurchase.create({
              data: {
                purchaseOrderId: purchaseOrder.id,
                ingredientId: ingredient.id,
                orderQuantity: receivedQuantity,
                receivedQuantity: receivedQuantity,
                unitId: parseInt(unitId),
                unitCost: cost,
                totalCost: itemTotal,
                batchNumber: batchNumber || null,
                expiryDate: expiryDate ? new Date(expiryDate) : null,
              },
            });

            const previousStock = ingredient.currentStock;
            const newStock = previousStock + receivedQuantity;

            const stockStatus =
              newStock <= 0
                ? "OUT_OF_STOCK"
                : newStock <= ingredient.minStock
                  ? "LOW_STOCK"
                  : "IN_STOCK";

            // Create stock movement
            await tx.stockMovement.create({
              data: {
                ingredientId: ingredient.id,
                movementType: "PURCHASE",
                quantity: receivedQuantity,
                unitId: parseInt(unitId),
                ingredientPurchaseId: ingredientPurchase.id,
                userId,
                previousStock,
                newStock,
                cost: itemTotal,
                notes:
                  notes ||
                  `Purchase received from ${purchaseOrder.orderNumber}`,
                movementDate: new Date(),
                restaurantId,
              },
            });

            // Update ingredient stock and cost
            await tx.ingredient.update({
              where: { id: ingredient.id },
              data: {
                currentStock: newStock,
                stockStatus,
                costPerUnit: cost,
              },
            });

            // Create batch if needed
            const shouldCreateBatch =
              batchNumber || expiryDate || ingredient.trackExpiry;
            if (shouldCreateBatch && receivedQuantity > 0) {
              await tx.ingredientBatch.create({
                data: {
                  ingredientId: ingredient.id,
                  batchNumber:
                    batchNumber || `BATCH-${Date.now()}-${ingredient.id}`,
                  quantity: receivedQuantity,
                  unitCost: cost,
                  purchaseDate: new Date(),
                  expiryDate: expiryDate ? new Date(expiryDate) : null,
                  restaurantId,
                },
              });
            }

            ingredientResults.push({
              ingredientId: ingredient.id,
              ingredientName: ingredient.name,
              purchaseOrder: purchaseOrder.orderNumber,
              ingredientPurchaseId: ingredientPurchase.id,
              newStock,
              previousStock,
            });
          }

          // Process asset purchases
          for (const purchase of assetPurchases) {
            const {
              assetId,
              assetName,
              quantity,
              unitCost,
              serialNumber,
              warrantyUntil,
              location,
              notes,
              description,
              category,
              assetType,
            } = purchase;

            // Validate required fields for assets
            if (!assetId && !assetName) {
              throw new Error(
                "Either assetId or assetName is required for asset purchases"
              );
            }
            if (!quantity || !unitCost) {
              throw new Error(
                "quantity and unitCost are required for asset purchases"
              );
            }

            let asset;

            // CASE 1: Existing asset
            if (assetId) {
              asset = await tx.asset.findFirst({
                where: {
                  id: parseInt(assetId),
                  restaurantId,
                  isDeleted: false,
                },
              });
              if (!asset) {
                throw new Error(`Asset with ID ${assetId} not found`);
              }
            }
            // CASE 2: New asset
            else if (assetName) {
              const existingAsset = await tx.asset.findFirst({
                where: { name: assetName, restaurantId, isDeleted: false },
              });

              if (existingAsset) {
                asset = existingAsset;
              } else {
                asset = await tx.asset.create({
                  data: {
                    name: assetName,
                    description: description || null,
                    category: category || null,
                    assetType: assetType || "EQUIPMENT",
                    restaurantId,
                    quantity: 0,
                    purchaseCost: parseFloat(unitCost),
                    status: "ACTIVE",
                    location: location || "Storage",
                    serialNumber: serialNumber || null,
                  },
                });
              }
            }

            const orderQuantity = parseInt(quantity);
            const cost = parseFloat(unitCost);
            const itemTotal = orderQuantity * cost;

            // Create asset purchase under the same purchase order
            const assetPurchase = await tx.assetPurchase.create({
              data: {
                purchaseOrderId: purchaseOrder.id,
                assetId: asset.id,
                orderQuantity: orderQuantity,
                unitCost: cost,
                totalCost: itemTotal,
                serialNumber: serialNumber || asset.serialNumber,
                warrantyUntil: warrantyUntil ? new Date(warrantyUntil) : null,
                location: location || asset.location,
              },
            });

            // Update asset quantity and value
            await tx.asset.update({
              where: { id: asset.id },
              data: {
                quantity: { increment: orderQuantity },
                purchaseCost: cost,
                purchaseDate: new Date(),
                status: "ACTIVE",
                location: location || asset.location,
              },
            });

            // Create asset movement
            await tx.assetMovement.create({
              data: {
                assetId: asset.id,
                fromLocation: null, // New purchase, no previous location
                toLocation: location || asset.location || "Storage",
                reason: `Purchase received from ${purchaseOrder.orderNumber}`,
                movedBy: userId,
                movedAt: new Date(),
                assetPurchaseId: assetPurchase.id,
                restaurantId,
              },
            });

            assetResults.push({
              assetId: asset.id,
              assetName: asset.name,
              purchaseOrder: purchaseOrder.orderNumber,
              assetPurchaseId: assetPurchase.id,
              newQuantity: asset.quantity + orderQuantity,
              previousQuantity: asset.quantity,
            });
          }

          return {
            purchaseOrder,
            ingredientPurchases: ingredientResults,
            assetPurchases: assetResults,
          };
        });

        const totalItems =
          result.ingredientPurchases.length + result.assetPurchases.length;

        return NextResponse.json(
          {
            success: true,
            data: result,
            message: `Purchase order ${result.purchaseOrder.orderNumber} created successfully with ${totalItems} items`,
          },
          { status: 201 }
        );
      } catch (error) {
        lastError = error;

        // Check if it's a unique constraint violation for orderNumber
        if (
          error.code === "P2002" &&
          error.meta?.target?.includes("orderNumber")
        ) {
          retryCount++;
          console.log(
            `Duplicate order number detected, retrying... (${retryCount}/${maxRetries})`
          );

          if (retryCount < maxRetries) {
            // Wait a bit before retrying (exponential backoff)
            const delay = Math.min(100 * Math.pow(2, retryCount), 2000); // Max 2 seconds
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
        }

        // If it's not a duplicate order number error or we've exhausted retries, throw it
        throw error;
      }
    }

    // If we get here, we've exhausted all retries
    throw new Error(
      `Failed to create purchase order after ${maxRetries} retries due to duplicate order numbers: ${lastError?.message}`
    );
  } catch (error) {
    console.error("Error receiving purchases:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to process purchases",
        message: error.message,
      },
      { status: 500 }
    );
  }
}
