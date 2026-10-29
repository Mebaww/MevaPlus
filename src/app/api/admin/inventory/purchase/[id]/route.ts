import type { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { convertBetweenUnits } from "@/lib/unitConversions";
import {
  INVENTORY_ROLES,
  PurchaseError,
  parsePurchasePayload,
} from "@/lib/purchase-payloads";

function stockStatusFor(currentStock: number, minStock: number) {
  if (currentStock <= 0) return "OUT_OF_STOCK" as const;
  if (currentStock <= minStock) return "LOW_STOCK" as const;
  return "IN_STOCK" as const;
}

async function syncStockAlert(
  tx: Prisma.TransactionClient,
  ingredient: { id: number; name: string; minStock: number },
  newStock: number,
  restaurantId: number,
  userId: number
) {
  if (newStock <= ingredient.minStock) {
    const existing = await tx.stockAlert.findFirst({
      where: {
        ingredientId: ingredient.id,
        restaurantId,
        alertType: "LOW_STOCK",
        isResolved: false,
      },
    });
    const message = `Low stock alert for ${ingredient.name}. Current: ${newStock}, Minimum: ${ingredient.minStock}`;
    if (existing) {
      await tx.stockAlert.update({
        where: { id: existing.id },
        data: { currentValue: newStock, message },
      });
    } else {
      await tx.stockAlert.create({
        data: {
          ingredientId: ingredient.id,
          alertType: "LOW_STOCK",
          currentValue: newStock,
          thresholdValue: ingredient.minStock,
          message,
          restaurantId,
        },
      });
    }
    return;
  }

  await tx.stockAlert.updateMany({
    where: {
      ingredientId: ingredient.id,
      restaurantId,
      alertType: "LOW_STOCK",
      isResolved: false,
    },
    data: { isResolved: true, resolvedAt: new Date(), resolvedById: userId },
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;
  const userId = Number(context.user.id);

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid purchase order ID is required", 400);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  let payload;
  try {
    payload = parsePurchasePayload(body, { defaultTaxRate: 0.15 });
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

    const updatedPurchase = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.purchaseOrder.findFirst({
        where: { id, restaurantId, isDeleted: false },
        include: {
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
        },
      });

      if (!existingOrder) {
        throw new PurchaseError("Purchase order not found", 404);
      }

      const units = await tx.unit.findMany({
        where: { restaurantId, isDeleted: false },
      });
      const unitById = new Map(units.map((unit) => [unit.id, unit]));

      // Track base-unit stock contributions so only the difference is applied.
      type StockEntry = {
        ingredient: {
          id: number;
          name: string;
          minStock: number;
          currentStock: number;
          costPerUnit: number;
          unit: { id: number; symbol: string; unitType: string };
        };
        oldBase: number;
        newBase: number;
        costPerBaseUnit: number | null;
      };
      const stock = new Map<number, StockEntry>();

      for (const item of existingOrder.ingredientPurchases) {
        const ingredient = item.ingredient;
        const baseQuantity =
          convertBetweenUnits(
            item.receivedQuantity,
            item.unit,
            ingredient.unit
          ) ?? item.receivedQuantity;

        const entry = stock.get(ingredient.id);
        if (entry) {
          entry.oldBase += baseQuantity;
        } else {
          const fresh = await tx.ingredient.findUniqueOrThrow({
            where: { id: ingredient.id },
            include: { unit: true },
          });
          stock.set(ingredient.id, {
            ingredient: fresh,
            oldBase: baseQuantity,
            newBase: 0,
            costPerBaseUnit: null,
          });
        }
      }

      let totalAmount = 0;
      const incomingIngredientIds: number[] = [];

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
        incomingIngredientIds.push(ingredient.id);

        await tx.ingredientPurchase.upsert({
          where: {
            purchaseOrderId_ingredientId: {
              purchaseOrderId: id,
              ingredientId: ingredient.id,
            },
          },
          create: {
            purchaseOrderId: id,
            ingredientId: ingredient.id,
            orderQuantity: purchase.quantity,
            receivedQuantity: purchase.quantity,
            unitId: purchase.unitId,
            unitCost: purchase.unitCost,
            totalCost: itemTotal,
            batchNumber: purchase.batchNumber,
            expiryDate: purchase.expiryDate,
          },
          update: {
            orderQuantity: purchase.quantity,
            receivedQuantity: purchase.quantity,
            unitId: purchase.unitId,
            unitCost: purchase.unitCost,
            totalCost: itemTotal,
            batchNumber: purchase.batchNumber,
            expiryDate: purchase.expiryDate,
            isDeleted: false,
          },
        });

        const entry = stock.get(ingredient.id);
        if (entry) {
          entry.newBase += baseQuantity;
          entry.costPerBaseUnit =
            baseQuantity > 0 ? itemTotal / baseQuantity : null;
          entry.ingredient = ingredient;
        } else {
          stock.set(ingredient.id, {
            ingredient,
            oldBase: 0,
            newBase: baseQuantity,
            costPerBaseUnit: baseQuantity > 0 ? itemTotal / baseQuantity : null,
          });
        }
      }

      for (const entry of stock.values()) {
        const delta = entry.newBase - entry.oldBase;
        if (delta === 0 && entry.costPerBaseUnit === null) continue;

        const current = await tx.ingredient.findUniqueOrThrow({
          where: { id: entry.ingredient.id },
          include: { unit: true },
        });

        if (delta !== 0) {
          const previousStock = current.currentStock;
          const newStock = previousStock + delta;

          await tx.stockMovement.create({
            data: {
              ingredientId: current.id,
              movementType: "ADJUSTMENT",
              quantity: delta,
              unitId: current.unitId,
              userId,
              previousStock,
              newStock,
              cost: Math.abs(delta) * (entry.costPerBaseUnit ?? 0),
              notes: `Updated purchase order ${existingOrder.orderNumber}`,
              movementDate: new Date(),
              restaurantId,
            },
          });

          await tx.ingredient.update({
            where: { id: current.id },
            data: {
              currentStock: newStock,
              stockStatus: stockStatusFor(newStock, current.minStock),
              ...(entry.costPerBaseUnit !== null
                ? { costPerUnit: entry.costPerBaseUnit }
                : {}),
            },
          });

          await syncStockAlert(
            tx,
            { id: current.id, name: current.name, minStock: current.minStock },
            newStock,
            restaurantId,
            userId
          );
        } else if (entry.costPerBaseUnit !== null) {
          await tx.ingredient.update({
            where: { id: current.id },
            data: { costPerUnit: entry.costPerBaseUnit },
          });
        }
      }

      if (incomingIngredientIds.length > 0) {
        await tx.ingredientPurchase.updateMany({
          where: {
            purchaseOrderId: id,
            ingredientId: { notIn: incomingIngredientIds },
            isDeleted: false,
          },
          data: { isDeleted: true },
        });
      } else {
        await tx.ingredientPurchase.updateMany({
          where: { purchaseOrderId: id, isDeleted: false },
          data: { isDeleted: true },
        });
      }

      // Assets keep whole-number quantities, so the same delta approach applies.
      type AssetEntry = {
        oldQuantity: number;
        newQuantity: number;
        location: string | null;
      };
      const assetStock = new Map<number, AssetEntry>();

      for (const item of existingOrder.assetPurchases) {
        assetStock.set(item.assetId, {
          oldQuantity: item.orderQuantity,
          newQuantity: 0,
          location: item.location,
        });
      }

      const incomingAssetIds: number[] = [];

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
        incomingAssetIds.push(asset.id);

        const assetPurchase = await tx.assetPurchase.upsert({
          where: {
            purchaseOrderId_assetId: {
              purchaseOrderId: id,
              assetId: asset.id,
            },
          },
          create: {
            purchaseOrderId: id,
            assetId: asset.id,
            orderQuantity: purchase.quantity,
            unitCost: purchase.unitCost,
            totalCost: itemTotal,
            serialNumber: purchase.serialNumber ?? asset.serialNumber,
            warrantyUntil: purchase.warrantyUntil,
            location: purchase.location ?? asset.location,
          },
          update: {
            orderQuantity: purchase.quantity,
            unitCost: purchase.unitCost,
            totalCost: itemTotal,
            serialNumber: purchase.serialNumber ?? asset.serialNumber,
            warrantyUntil: purchase.warrantyUntil,
            location: purchase.location ?? asset.location,
            isDeleted: false,
          },
        });

        const entry = assetStock.get(asset.id);
        if (entry) {
          entry.newQuantity += purchase.quantity;
          entry.location = purchase.location ?? asset.location;
        } else {
          assetStock.set(asset.id, {
            oldQuantity: 0,
            newQuantity: purchase.quantity,
            location: purchase.location ?? asset.location,
          });
        }

        const delta = purchase.quantity;
        if (delta !== 0) {
          await tx.assetMovement.create({
            data: {
              assetId: asset.id,
              fromLocation: null,
              toLocation: purchase.location ?? asset.location ?? "Storage",
              reason: `Updated purchase order ${existingOrder.orderNumber}`,
              movedBy: userId,
              movedAt: new Date(),
              assetPurchaseId: assetPurchase.id,
              restaurantId,
            },
          });
        }
      }

      for (const [assetId, entry] of assetStock) {
        const delta = entry.newQuantity - entry.oldQuantity;
        if (delta === 0) continue;

        await tx.asset.update({
          where: { id: assetId },
          data: {
            quantity: { increment: delta },
            purchaseDate: new Date(),
            status: "ACTIVE",
            ...(entry.location ? { location: entry.location } : {}),
          },
        });
      }

      if (incomingAssetIds.length > 0) {
        await tx.assetPurchase.updateMany({
          where: {
            purchaseOrderId: id,
            assetId: { notIn: incomingAssetIds },
            isDeleted: false,
          },
          data: { isDeleted: true },
        });
      } else {
        await tx.assetPurchase.updateMany({
          where: { purchaseOrderId: id, isDeleted: false },
          data: { isDeleted: true },
        });
      }

      const taxAmount = totalAmount * taxRate;
      const finalAmount = totalAmount + taxAmount;

      return tx.purchaseOrder.update({
        where: { id },
        data: {
          supplierId,
          notes: orderNotes,
          taxRate,
          totalAmount,
          taxAmount,
          finalAmount,
          status: "RECEIVED",
          receivedDate: new Date(),
        },
        include: {
          supplier: true,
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
        },
      });
    });

    return jsonSuccess(updatedPurchase, {
      message: "Purchase order updated successfully",
    });
  } catch (error) {
    if (error instanceof PurchaseError) {
      return jsonError(error.message, error.status);
    }
    console.error("Error updating purchase order:", error);
    return jsonError("Failed to update purchase order", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(INVENTORY_ROLES);
  if (context.error) return context.error;

  const restaurantId = context.restaurantId;
  const userId = Number(context.user.id);

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid purchase order ID is required", 400);

  try {
    const existingOrder = await prisma.purchaseOrder.findFirst({
      where: { id, restaurantId, isDeleted: false },
      include: {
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
      },
    });

    if (!existingOrder) {
      return jsonError("Purchase order not found", 404);
    }

    const deletedPurchase = await prisma.$transaction(async (tx) => {
      for (const item of existingOrder.ingredientPurchases) {
        const ingredient = item.ingredient;
        const baseQuantity =
          convertBetweenUnits(
            item.receivedQuantity,
            item.unit,
            ingredient.unit
          ) ?? item.receivedQuantity;

        const current = await tx.ingredient.findUniqueOrThrow({
          where: { id: ingredient.id },
        });
        const previousStock = current.currentStock;
        const newStock = Math.max(0, previousStock - baseQuantity);

        await tx.stockMovement.create({
          data: {
            ingredientId: ingredient.id,
            movementType: "ADJUSTMENT",
            quantity: -Math.abs(baseQuantity),
            unitId: current.unitId,
            userId,
            previousStock,
            newStock,
            cost: 0,
            notes: `Purchase order ${existingOrder.orderNumber} deleted`,
            movementDate: new Date(),
            restaurantId,
          },
        });

        await tx.ingredient.update({
          where: { id: ingredient.id },
          data: {
            currentStock: newStock,
            stockStatus: stockStatusFor(newStock, current.minStock),
          },
        });
      }

      for (const item of existingOrder.assetPurchases) {
        const current = await tx.asset.findUniqueOrThrow({
          where: { id: item.assetId },
          select: { quantity: true },
        });

        await tx.asset.update({
          where: { id: item.assetId },
          data: {
            quantity: Math.max(0, current.quantity - item.orderQuantity),
          },
        });
      }

      await tx.ingredientPurchase.updateMany({
        where: { purchaseOrderId: id, isDeleted: false },
        data: { isDeleted: true },
      });

      await tx.assetPurchase.updateMany({
        where: { purchaseOrderId: id, isDeleted: false },
        data: { isDeleted: true },
      });

      return tx.purchaseOrder.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date() },
      });
    });

    return jsonSuccess(deletedPurchase, {
      message: "Purchase order deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting purchase order:", error);
    return jsonError("Failed to delete purchase order", 500);
  }
}
