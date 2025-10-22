import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

// Helper function to generate purchase order number
async function generateOrderNumber(restaurantId) {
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

  return `PO-${year}-${(count + 1).toString().padStart(4, "0")}`;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;

    const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const data = {};

    // Fetch all purchases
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
        items: {
          include: {
            ingredient: {
              include: {
                unit: true,
              },
            },
            unit: true,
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
    const { purchases, supplierId, orderNotes, taxRate = 0 } = body;

    if (!purchases || !Array.isArray(purchases) || purchases.length === 0) {
      return NextResponse.json(
        { success: false, error: "Purchases array is required" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const results = [];
      let totalAmount = 0;
      const purchaseItemsData = [];

      // Calculate totals first
      for (const purchase of purchases) {
        const { ingredientId, ingredientName, quantity, unitId, unitCost } =
          purchase;

        const receivedQuantity = parseFloat(quantity);
        const cost = parseFloat(unitCost);
        const itemTotal = receivedQuantity * cost;
        totalAmount += itemTotal;

        purchaseItemsData.push({
          purchase,
          receivedQuantity,
          cost,
          itemTotal,
        });
      }

      const taxAmount = totalAmount * (parseFloat(taxRate) || 0);
      const finalAmount = totalAmount + taxAmount;

      // Create purchase order
      const purchaseOrder = await tx.purchaseOrder.create({
        data: {
          orderNumber: await generateOrderNumber(restaurantId),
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

      // Process each purchase item
      for (const {
        purchase,
        receivedQuantity,
        cost,
        itemTotal,
      } of purchaseItemsData) {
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

        let ingredient;

        // CASE 1: Existing ingredient
        if (ingredientId) {
          ingredient = await tx.ingredient.findFirst({
            where: { id: parseInt(ingredientId), restaurantId, isDeleted: false },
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
                costPerUnit: cost,
                trackExpiry: trackExpiry || false,
                shelfLifeDays: trackExpiry ? 30 : null,
                stockStatus: "IN_STOCK",
              },
            });
          }
        }

        // Create purchase item
        const purchaseItem = await tx.purchaseItem.create({
          data: {
            purchaseOrderId: purchaseOrder.id,
            ingredientId: ingredient.id,
            orderQuantity: receivedQuantity,
            unitId: parseInt(unitId),
            unitCost: cost,
            receivedQuantity,
            totalCost: itemTotal,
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

        await tx.stockMovement.create({
          data: {
            ingredientId: ingredient.id,
            movementType: "PURCHASE",
            quantity: receivedQuantity,
            unitId: parseInt(unitId),
            purchaseItemId: purchaseItem.id,
            userId,
            previousStock,
            newStock,
            cost: itemTotal,
            notes:
              notes || `Purchase received from ${purchaseOrder.orderNumber}`,
            movementDate: new Date(),
            restaurantId,
          },
        });

        await tx.ingredient.update({
          where: { id: ingredient.id },
          data: {
            currentStock: newStock,
            stockStatus,
            costPerUnit: cost,
          },
        });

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

        results.push({
          ingredientId: ingredient.id,
          ingredientName: ingredient.name,
          purchaseOrder: purchaseOrder.orderNumber,
          purchaseItemId: purchaseItem.id,
          newStock,
          previousStock,
        });
      }

      return { purchaseOrder, items: results };
    });

    return NextResponse.json(
      {
        success: true,
        data: result,
        message: `${purchases.length} purchases received successfully with purchase order ${result.purchaseOrder.orderNumber}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error receiving purchases:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process purchases" },
      { status: 500 }
    );
  }
}
