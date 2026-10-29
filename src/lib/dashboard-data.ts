import {
  getOrdersByType,
  getRevenueAnalytics,
  getTopDishes,
} from "@/lib/analytics-queries";
import type { TimeRange } from "@/lib/analytics-range";
import type {
  OrdersByTypeItem,
  RevenueAnalyticsData,
  TopDishItem,
} from "@/types/analytics";

export type DashboardAnalytics = {
  revenue: RevenueAnalyticsData;
  topDishes: TopDishItem[];
  ordersByType: OrdersByTypeItem[];
};

const EMPTY_REVENUE: RevenueAnalyticsData = {
  data: [],
  growth: null,
  totalRevenue: 0,
  peakOrderingHour: "N/A",
};

/**
 * Loads every dashboard panel for a restaurant.
 *
 * Panels are independent, so one failing query must not blank the whole
 * dashboard: each failure falls back to an empty panel and is logged.
 */
export async function loadDashboardAnalytics(
  restaurantId: number,
  timeRange: TimeRange
): Promise<DashboardAnalytics> {
  const [revenue, topDishes, ordersByType] = await Promise.allSettled([
    getRevenueAnalytics(restaurantId, timeRange),
    getTopDishes(restaurantId, timeRange),
    getOrdersByType(restaurantId, timeRange),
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

  return {
    revenue: revenue.status === "fulfilled" ? revenue.value : EMPTY_REVENUE,
    topDishes: topDishes.status === "fulfilled" ? topDishes.value : [],
    ordersByType: ordersByType.status === "fulfilled" ? ordersByType.value : [],
  };
}
