import prisma from "@/lib/prisma";
import { getDatesFromTimeRange } from "../utils/DataRange";

export async function getTopDishes(limit = 6, restaurantId, timeRange ) {

  const { start, end } = getDatesFromTimeRange(timeRange);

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
  return sortedDishes.length > 0 ? sortedDishes : [];
}