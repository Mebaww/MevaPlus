import { startOfMonth, endOfMonth } from "date-fns";
import prisma from "@/lib/prisma";

export async function getTopDishesThisMonth(limit = 6, businessId) {
  const start = startOfMonth(new Date("2025-06-01")); // replace with `new Date()` in production
  const end = endOfMonth(new Date("2025-07-10"));

  const orderItems = await prisma.orderItem.findMany({
    where: {
      createdAt: { gte: start, lte: end },
      order: {
        businessId,
        status: "completed", // or remove if you're not marking completed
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
