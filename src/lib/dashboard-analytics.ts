import type {
  AnalyticsPanelErrors,
  OrdersByTypeItem,
  RevenueAnalyticsData,
  TopDishItem,
} from "@/types/analytics";

export type DashboardAnalytics = {
  revenue: RevenueAnalyticsData | null;
  topDishes: TopDishItem[] | null;
  ordersByType: OrdersByTypeItem[] | null;
  errors: AnalyticsPanelErrors;
};

/**
 * Combines the settled dashboard queries without ever turning a failed
 * financial query into a zero-valued panel. A failed panel becomes `null` and
 * sets its error flag so the UI can render "Unavailable" instead of "ETB 0.00".
 *
 * Kept separate from the Prisma queries so this behavior can be unit tested.
 */
export function combineDashboardAnalytics(
  revenue: PromiseSettledResult<RevenueAnalyticsData>,
  topDishes: PromiseSettledResult<TopDishItem[]>,
  ordersByType: PromiseSettledResult<OrdersByTypeItem[]>
): DashboardAnalytics {
  return {
    revenue: revenue.status === "fulfilled" ? revenue.value : null,
    topDishes: topDishes.status === "fulfilled" ? topDishes.value : null,
    ordersByType:
      ordersByType.status === "fulfilled" ? ordersByType.value : null,
    errors: {
      revenue: revenue.status === "rejected",
      topDishes: topDishes.status === "rejected",
      ordersByType: ordersByType.status === "rejected",
    },
  };
}
