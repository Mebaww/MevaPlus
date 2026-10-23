import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { getAnalyticsRange, normalizeTimeRange } from "@/lib/analytics-range";
import type { TopDishItem } from "@/types/analytics";

export async function GET(request: Request) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { searchParams } = new URL(request.url);
  const timeRange = normalizeTimeRange(searchParams.get("timeRange"));
  const range = getAnalyticsRange(timeRange);

  try {
    const grouped = await prisma.orderItem.groupBy({
      by: ["dishId"],
      where: {
        isVoided: false,
        order: {
          restaurantId: context.restaurantId,
          status: { not: "cancelled" },
          visit: {
            transactions: {
              some: {
                restaurantId: context.restaurantId,
                createdAt: { gte: range.currentStart, lte: range.currentEnd },
              },
            },
          },
        },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 6,
    });

    if (grouped.length === 0) return jsonSuccess<TopDishItem[]>([]);

    const dishes = await prisma.dish.findMany({
      where: {
        id: { in: grouped.map((entry) => entry.dishId) },
        restaurantId: context.restaurantId,
      },
      select: { id: true, name: true },
    });
    const names = new Map(dishes.map((dish) => [dish.id, dish.name]));

    const result: TopDishItem[] = grouped.map((entry) => ({
      label: names.get(entry.dishId) || "Unknown",
      quantity: entry._sum.quantity || 0,
    }));

    return jsonSuccess<TopDishItem[]>(result);
  } catch (error) {
    console.error("API Error: Failed to fetch top dishes", error);
    return jsonError("Failed to fetch analytics", 500);
  }
}
