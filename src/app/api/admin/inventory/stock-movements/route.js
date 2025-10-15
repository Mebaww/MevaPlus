import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  const session = getServerSession(authOptions);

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
          select: { id: true, name: true },
        },
      },
      orderBy: { movementDate: "desc" },
      take: 50,
    });

    return NextResponse.json({ success: true, data: movements });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Failed to fetch stock movements" },
      { status: 500 }
    );
  }
}

// CREATE stock movement (add/remove stock)
export async function POST(req) {
  const session = getServerSession(authOptions);
  const userId = session?.user?.id;

  const restaurantId = session?.user?.restaurantId;
  try {
    const body = await req.json();
    const { ingredientId, movementType, quantity, unitId, cost, notes } = body;

    if (!ingredientId || !movementType || !quantity || !unitId) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Get current ingredient
      const ingredient = await tx.ingredient.findFirst({
        where: { id: ingredientId, restaurantId },
      });

      if (!ingredient) {
        throw new Error("Ingredient not found");
      }

      // 2. Calculate new stock
      const previousStock = ingredient.currentStock;
      let newStock = previousStock;

      if (movementType === "PURCHASE" || movementType === "ADJUSTMENT") {
        newStock += quantity;
      } else if (movementType === "CONSUMPTION" || movementType === "WASTE") {
        newStock -= quantity;
        if (newStock < 0) throw new Error("Insufficient stock");
      }

      // 3. Calculate stock status
      const stockStatus =
        newStock <= 0
          ? "OUT_OF_STOCK"
          : newStock <= ingredient.minStock
            ? "LOW_STOCK"
            : "IN_STOCK";

      // 4. Create stock movement
      const stockMovement = await tx.stockMovement.create({
        data: {
          ingredientId,
          movementType,
          quantity:
            movementType === "CONSUMPTION" || movementType === "WASTE"
              ? -quantity
              : quantity,
          unitId,
          userId,
          previousStock,
          newStock,
          cost,
          notes,
          restaurantId,
        },
        include: {
          ingredient: { include: { unit: true } },
          unit: true,
          user: { select: { id: true, name: true } },
        },
      });

      // 5. Update ingredient stock
      await tx.ingredient.update({
        where: { id: ingredientId },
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
