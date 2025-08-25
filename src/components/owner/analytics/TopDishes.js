import prisma from "@/lib/prisma";
import { getDatesFromTimeRange } from "../utils/DataRange";

export async function getTopDishes(limit = 6, businessId, timeRange = "30d") {
  // Get the start and end dates based on the timeRange
  const { start, end } = getDatesFromTimeRange(timeRange);

  // Fetch all completed orders for the specified business and time range
  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: "completed",
      createdAt: { gte: start, lte: end },
    },
    select: {
      items: { // Assuming 'items' is the correct relation name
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