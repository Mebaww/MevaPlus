


import prisma from "@/lib/prisma";
import { getDatesFromTimeRange } from "../utils/DataRange";

export async function getTopDishes(limit = 6, businessId, timeRange = "30d") {

  const { start, end } = getDatesFromTimeRange(timeRange);

  const orderItems = await prisma.orderItem.findMany({
    where: {
      order: {
        createdAt: { gte: start, lte: end },
        businessId,
        status: "completed",
      },
    },
    select: {
      dishId: true,
      dish: {
        select: { name: true },
      },
      quantity: true,
    },
  });

  const counts = {};
  for (const item of orderItems) {
    const key = item.dishId;
    if (!counts[key]) {
      counts[key] = { label: item.dish?.name ?? "Unknown", quantity: 0 };
    }
    counts[key].quantity += item.quantity;
  }

  const sorted = Object.values(counts)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit);

  return sorted;
}