import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;

  try {
    const movements = await prisma.stockMovement.findMany({
      where: {
        restaurantId,
      },
      include: {
        ingredient: {
          include: { unit: true },
        },
        unit: true,
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { movementDate: "desc" },
      take: 100, // Increased limit for better data
    });

    return NextResponse.json({ success: true, data: movements });
  } catch (error) {
    console.error("Error fetching stock movements:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch stock movements" },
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
    const { ingredientId, movementType, quantity, unitId, cost, notes, movementDate } = body;

    if (!ingredientId || !movementType || quantity === undefined || !unitId) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Get current ingredient with proper relations
      const ingredient = await tx.ingredient.findFirst({
        where: { 
          id: parseInt(ingredientId), 
          restaurantId,
          isDeleted: false 
        },
        include: {
          unit: true,
        },
      });

      if (!ingredient) {
        throw new Error("Ingredient not found");
      }

      // 2. Calculate new stock
      const previousStock = ingredient.currentStock;
      let newStock = previousStock;
      let finalQuantity = parseFloat(quantity);

      if (movementType === "PURCHASE" || movementType === "ADJUSTMENT") {
        newStock += finalQuantity;
      } else if (movementType === "CONSUMPTION" || movementType === "WASTE") {
        newStock -= Math.abs(finalQuantity);
        if (newStock < 0) throw new Error("Insufficient stock");
      }

      // 3. Calculate stock status
      const stockStatus =
        newStock <= 0
          ? "OUT_OF_STOCK"
          : newStock <= ingredient.minStock
            ? "LOW_STOCK"
            : "IN_STOCK";

      // 4. Create stock movement with all tracking data
      const stockMovement = await tx.stockMovement.create({
        data: {
          ingredientId: parseInt(ingredientId),
          movementType,
          quantity: finalQuantity, // Store the actual quantity (positive/negative)
          unitId: parseInt(unitId),
          userId,
          previousStock,
          newStock,
          cost: cost ? parseFloat(cost) : null,
          notes: notes || `Manual ${movementType.toLowerCase()}`,
          movementDate: movementDate ? new Date(movementDate) : new Date(),
          restaurantId,
        },
        include: {
          ingredient: { 
            include: { 
              unit: true,
            } 
          },
          unit: true,
          user: { 
            select: { 
              id: true, 
              name: true, 
              email: true 
            } 
          },
        },
      });

      // 5. Update ingredient stock and status
      await tx.ingredient.update({
        where: { id: parseInt(ingredientId) },
        data: {
          currentStock: newStock,
          stockStatus,
        },
      });

      return stockMovement;
    });

    return NextResponse.json(
      {
        success: true,
        data: result,
        message: `Stock ${movementType.toLowerCase()} recorded successfully`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating stock movement:", error);

    if (error.message.includes("Insufficient stock")) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { success: false, error: "Failed to process stock movement" },
      { status: 500 }
    );
  }
}