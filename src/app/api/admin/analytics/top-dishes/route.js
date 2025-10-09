import { getDatesFromTimeRange } from "@/components/owner/utils/DataRange";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  const session = await getServerSession(authOptions);

  const { searchParams } = new URL(req.url);
  const timeRange = searchParams.get("timeRange") || "7d";
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner", "manager"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  const { start, end } = getDatesFromTimeRange(timeRange);
  const limit = 6;
  try {
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: "completed",
        createdAt: { gte: start, lte: end },
      },
      select: {
        items: {
          select: {
            dishId: true,
            quantity: true,
            dish: {
              select: { name: true },
            },
          },
        },
      },
    });

    const dishCounts = new Map();

    // Aggregate quantities for each dish
    orders.forEach((order) => {
      order.items.forEach((item) => {
        const { dishId, quantity, dish } = item;
        const currentCount = dishCounts.get(dishId) || {
          label: dish?.name ?? "Unknown",
          quantity: 0,
        };
        currentCount.quantity += quantity;
        dishCounts.set(dishId, currentCount);
      });
    });

    // Convert the Map to an array, sort, and slice
    const sortedDishes = Array.from(dishCounts.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, limit);

    // Return the sorted list or an empty array if no data exists
    return NextResponse.json(sortedDishes.length > 0 ? sortedDishes : []);
  } catch (error) {
    console.error("API Error: Failed to fetch top dishes", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
