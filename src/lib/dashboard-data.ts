import {
  getOrdersByType,
  getRevenueAnalytics,
  getTopDishes,
} from "@/lib/analytics-queries";
import type { TimeRange } from "@/lib/analytics-range";
import {
  combineDashboardAnalytics,
  type DashboardAnalytics,
} from "@/lib/dashboard-analytics";

export type { DashboardAnalytics } from "@/lib/dashboard-analytics";

/**
 * Loads every dashboard panel for a restaurant.
 *
 * A single `now` is used for all three queries so every panel describes the
 * exact same time window even when the request lands on a day/month boundary.
 *
 * Failed panels return `null` (plus an error flag) instead of an empty/zero
 * value. Financial figures must never silently render as "ETB 0.00" when the
 * underlying query failed.
 */
export async function loadDashboardAnalytics(
  restaurantId: number,
  timeRange: TimeRange,
  now = new Date()
): Promise<DashboardAnalytics> {
  const [revenue, topDishes, ordersByType] = await Promise.allSettled([
    getRevenueAnalytics(restaurantId, timeRange, now),
    getTopDishes(restaurantId, timeRange, 6, now),
    getOrdersByType(restaurantId, timeRange, now),
  ]);

  if (revenue.status === "rejected") {
    console.error("Dashboard revenue query failed:", revenue.reason);
  }
  if (topDishes.status === "rejected") {
    console.error("Dashboard top dishes query failed:", topDishes.reason);
  }
  if (ordersByType.status === "rejected") {
    console.error("Dashboard order type query failed:", ordersByType.reason);
  }

  return combineDashboardAnalytics(revenue, topDishes, ordersByType);
}
