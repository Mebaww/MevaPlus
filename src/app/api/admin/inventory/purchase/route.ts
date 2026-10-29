import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { convertBetweenUnits } from "@/lib/unitConversions";
import {
  INVENTORY_ROLES,
  PurchaseError,
  isDuplicateOrderNumber,
  parsePurchasePayload,
} from "@/lib/purchase-payloads";

const MAX_RETRIES = 5;

async function generateOrderNumber(restaurantId: number, attempt = 0) {
  const year = new Date().getFullYear();
  const count = await prisma.purchaseOrder.count({
    where: {
      restaurantId,
      orderDate: {
        gte: new Date(`${year}-01-01`),
        lt: new Date(`${year + 1}-01-01`),
      },
    },
  });

  const baseNumber = count + 1 + attempt;
  return `PO-${year}-${baseNumber.toString().padStart(4, "0")}`;
}

export async function GET() {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;

  try {
    const [purchases, suppliers, ingredients, assets, units] =
      await Promise.all([
        prisma.purchaseOrder.findMany({
          where: { restaurantId, isDeleted: false },
          include: {
            supplier: {
              select: {
                id: true,
                name: true,
                contactPerson: true,
                phone: true,
              },
            },
            ingredientPurchases: {
              where: { isDeleted: false },
              include: {
                ingredient: { include: { unit: true } },
                unit: true,
              },
            },
            assetPurchases: {
              where: { isDeleted: false },
              include: { asset: true },
            },
            user: {
              select: { id: true, name: true, role: true },
            },
          },
          orderBy: { orderDate: "desc" },
        }),
        prisma.supplier.findMany({
          where: { restaurantId, isDeleted: false, isActive: true },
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
        }),
        prisma.ingredient.findMany({
          where: { restaurantId, isDeleted: false },
          include: { unit: true },
          orderBy: { name: "asc" },
        }),
        prisma.asset.findMany({
          where: { restaurantId, isDeleted: false },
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
        }),
        prisma.unit.findMany({
          where: { restaurantId, isDeleted: false },
          orderBy: { name: "asc" },
        }),
      ]);

    return jsonSuccess({
      purchases,
      suppliers,
      ingredients,
      assets,
      units,
    });
  } catch (error) {
    console.error("Error fetching purchase data:", error);
    return jsonError("Failed to fetch purchase data", 500);
  }
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;
  const userId = Number(context.user.id);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  let payload;
  try {
    payload = parsePurchasePayload(body);
  } catch (error) {
    if (error instanceof PurchaseError) {
      return jsonError(error.message, error.status);
    }
    throw error;
  }

  const { supplierId, taxRate, orderNotes, ingredientPurchases, assetPurchases } =
    payload;

  try {
    if (supplierId) {
      const supplier = await prisma.supplier.findFirst({
        where: { id: supplierId, restaurantId, isDeleted: false },
        select: { id: true },
      });
      if (!supplier) return jsonError("Supplier not found", 404);
    }

    for (let attempt = 0; attempt < MAX_RETRIES; attempt += 1) {
      const orderNumber = await generateOrderNumber(restaurantId, attempt);

      try {
        const result = await prisma.$transaction(async (tx) => {
          const units = await tx.unit.findMany({
            where: { restaurantId, isDeleted: false },
          });
          const unitById = new Map(units.map((unit) => [unit.id, unit]));

          const purchaseOrder = await tx.purchaseOrder.create({
            data: {
              orderNumber,
              supplierId,
              status: "RECEIVED",
              orderDate: new Date(),
              receivedDate: new Date(),
              taxRate,
              userId,
              restaurantId,
              notes: orderNotes,
            },
          });

          const ingredientResults: Array<Record<string, unknown>> = [];
          const assetResults: Array<Record<string, unknown>> = [];
          let totalAmount = 0;

          for (const purchase of ingredientPurchases) {
            const purchaseUnit = unitById.get(purchase.unitId);
            if (!purchaseUnit) {
              throw new PurchaseError("One or more units were not found");
            }

            let ingredient;
            if (purchase.ingredientId) {
              ingredient = await tx.ingredient.findFirst({
                where: {
                  id: purchase.ingredientId,
                  restaurantId,
                  isDeleted: false,
                },
                include: { unit: true },
              });
              if (!ingredient) {
                throw new PurchaseError(
                  `Ingredient with ID ${purchase.ingredientId} not found`,
                  404
                );
              }
            } else if (purchase.ingredientName) {
              const existing = await tx.ingredient.findFirst({
                where: {
                  name: purchase.ingredientName,
                  restaurantId,
                  isDeleted: false,
                },
                include: { unit: true },
              });

              ingredient =
                existing ??
                (await tx.ingredient.create({
                  data: {
                    name: purchase.ingredientName,
                    description: purchase.description,
                    category: purchase.category,
                    restaurantId,
                    unitId: purchase.unitId,
                    currentStock: 0,
                    minStock: purchase.minStock,
                    costPerUnit: purchase.unitCost,
                    trackExpiry: purchase.trackExpiry,
                    shelfLifeDays: purchase.trackExpiry ? 30 : null,
                    stockStatus: "OUT_OF_STOCK",
                  },
                  include: { unit: true },
                }));
            } else {
              throw new PurchaseError(
                "Either ingredientId or ingredientName is required for ingredient purchases"
              );
            }

            const baseQuantity = convertBetweenUnits(
              purchase.quantity,
              purchaseUnit,
              ingredient.unit
            );
            if (baseQuantity === null) {
              throw new PurchaseError(
                `Unit ${purchaseUnit.symbol} is not compatible with ${ingredient.unit.symbol} for ${ingredient.name}`
              );
            }

            const itemTotal = purchase.quantity * purchase.unitCost;
            totalAmount += itemTotal;

            const ingredientPurchase = await tx.ingredientPurchase.create({
              data: {
                purchaseOrderId: purchaseOrder.id,
                ingredientId: ingredient.id,
                orderQuantity: purchase.quantity,
                receivedQuantity: purchase.quantity,
                unitId: purchase.unitId,
                unitCost: purchase.unitCost,
                totalCost: itemTotal,
                batchNumber: purchase.batchNumber,
                expiryDate: purchase.expiryDate,
              },
            });

            const previousStock = ingredient.currentStock;
            const newStock = previousStock + baseQuantity;
            const stockStatus =
              newStock <= 0
                ? "OUT_OF_STOCK"
                : newStock <= ingredient.minStock
                  ? "LOW_STOCK"
                  : "IN_STOCK";

            await tx.stockMovement.create({
              data: {
                ingredientId: ingredient.id,
                movementType: "PURCHASE",
                quantity: baseQuantity,
                unitId: ingredient.unitId,
                ingredientPurchaseId: ingredientPurchase.id,
                userId,
                previousStock,
                newStock,
                cost: itemTotal,
                notes:
                  purchase.notes ||
                  `Purchase received from ${purchaseOrder.orderNumber}`,
                movementDate: new Date(),
                restaurantId,
              },
            });

            const costPerBaseUnit =
              baseQuantity > 0
                ? itemTotal / baseQuantity
                : ingredient.costPerUnit;

            await tx.ingredient.update({
              where: { id: ingredient.id },
              data: {
                currentStock: newStock,
                stockStatus,
                costPerUnit: costPerBaseUnit,
              },
            });

            if (
              (purchase.batchNumber ||
                purchase.expiryDate ||
                ingredient.trackExpiry) &&
              baseQuantity > 0
            ) {
              await tx.ingredientBatch.create({
                data: {
                  ingredientId: ingredient.id,
                  batchNumber:
                    purchase.batchNumber ||
                    `BATCH-${Date.now()}-${ingredient.id}`,
                  quantity: baseQuantity,
                  unitCost: costPerBaseUnit,
                  purchaseDate: new Date(),
                  expiryDate: purchase.expiryDate,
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

          for (const purchase of assetPurchases) {
            let asset;
            if (purchase.assetId) {
              asset = await tx.asset.findFirst({
                where: {
                  id: purchase.assetId,
                  restaurantId,
                  isDeleted: false,
                },
              });
              if (!asset) {
                throw new PurchaseError(
                  `Asset with ID ${purchase.assetId} not found`,
                  404
                );
              }
            } else if (purchase.assetName) {
              const existing = await tx.asset.findFirst({
                where: {
                  name: purchase.assetName,
                  restaurantId,
                  isDeleted: false,
                },
              });

              asset =
                existing ??
                (await tx.asset.create({
                  data: {
                    name: purchase.assetName,
                    description: purchase.description,
                    category: purchase.category,
                    assetType: purchase.assetType ?? "EQUIPMENT",
                    restaurantId,
                    quantity: 0,
                    purchaseCost: purchase.unitCost,
                    status: "ACTIVE",
                    location: purchase.location ?? "Storage",
                    serialNumber: purchase.serialNumber,
                  },
                }));
            } else {
              throw new PurchaseError(
                "Either assetId or assetName is required for asset purchases"
              );
            }

            const itemTotal = purchase.quantity * purchase.unitCost;
            totalAmount += itemTotal;

            const assetPurchase = await tx.assetPurchase.create({
              data: {
                purchaseOrderId: purchaseOrder.id,
                assetId: asset.id,
                orderQuantity: purchase.quantity,
                unitCost: purchase.unitCost,
                totalCost: itemTotal,
                serialNumber: purchase.serialNumber ?? asset.serialNumber,
                warrantyUntil: purchase.warrantyUntil,
                location: purchase.location ?? asset.location,
              },
            });

            await tx.asset.update({
              where: { id: asset.id },
              data: {
                quantity: { increment: purchase.quantity },
                purchaseCost: purchase.unitCost,
                purchaseDate: new Date(),
                status: "ACTIVE",
                location: purchase.location ?? asset.location,
              },
            });

            await tx.assetMovement.create({
              data: {
                assetId: asset.id,
                fromLocation: null,
                toLocation: purchase.location ?? asset.location ?? "Storage",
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
              newQuantity: asset.quantity + purchase.quantity,
              previousQuantity: asset.quantity,
            });
          }

          const taxAmount = totalAmount * taxRate;
          const finalAmount = totalAmount + taxAmount;

          const updatedOrder = await tx.purchaseOrder.update({
            where: { id: purchaseOrder.id },
            data: { totalAmount, taxAmount, finalAmount },
          });

          return {
            purchaseOrder: updatedOrder,
            ingredientPurchases: ingredientResults,
            assetPurchases: assetResults,
          };
        });

        const totalItems =
          result.ingredientPurchases.length + result.assetPurchases.length;

        return jsonSuccess(result, {
          status: 201,
          message: `Purchase order ${result.purchaseOrder.orderNumber} created successfully with ${totalItems} items`,
        });
      } catch (error) {
        if (isDuplicateOrderNumber(error)) {
          const delay = Math.min(100 * 2 ** attempt, 2000);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }

    return jsonError(
      "Could not allocate a unique purchase order number, please try again",
      409
    );
  } catch (error) {
    if (error instanceof PurchaseError) {
      return jsonError(error.message, error.status);
    }
    console.error("Error receiving purchases:", error);
    return jsonError("Failed to process purchases", 500);
  }
}
