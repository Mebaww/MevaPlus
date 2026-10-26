import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { normalizeTimeRange } from "@/lib/analytics-range";
import { getTopDishes } from "@/lib/analytics-queries";
import type { TopDishItem } from "@/types/analytics";

export async function GET(request: Request) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { searchParams } = new URL(request.url);
  const timeRange = normalizeTimeRange(searchParams.get("timeRange"));

  try {
    const result = await getTopDishes(context.restaurantId, timeRange);
    return jsonSuccess<TopDishItem[]>(result);
  } catch (error) {
    console.error("API Error: Failed to fetch top dishes", error);
    return jsonError("Failed to fetch analytics", 500);
  }
}
