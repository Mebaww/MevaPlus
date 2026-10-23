import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import BaseDashboard from "@/components/admin/shared/dashboard/baseDashboard";
import { unwrapApiData } from "@/lib/api-client";
import { headers } from "next/headers";
import type {
  BaseDashboardProps,
  OrdersByTypeItem,
  RevenueAnalyticsData,
  TopDishItem,
} from "@/types/analytics";
import type { AuthOptions } from "next-auth";
import { normalizeTimeRange } from "@/lib/analytics-range";

type PageProps = {
  searchParams: Promise<{ timeRange?: string }>;
};

export default async function ManagerOverviewDashboard({
  searchParams,
}: PageProps) {
  const session = await getServerSession(authOptions as AuthOptions);
  const role = session?.user?.role;
  const restaurantId = session?.user?.restaurantId;

  const resolvedSearchParams = await searchParams;
  const timeRange = normalizeTimeRange(resolvedSearchParams?.timeRange);

  if (!restaurantId) {
    return <div className="p-4 text-muted-foreground">Please log in again.</div>;
  }
  if (role !== "manager" && role !== "owner") {
    return <div className="p-4 text-destructive">Unauthorized access.</div>;
  }

  const requestHeaders = await headers();
  const forwardedHost = requestHeaders.get("x-forwarded-host");
  const host = forwardedHost || requestHeaders.get("host") || "localhost:3000";
  const proto = requestHeaders.get("x-forwarded-proto") || "http";
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;
  const fetchHeaders = new Headers(requestHeaders);

  try {
    const [revenueResult, topDishesResult, orderByTypeResult] =
      await Promise.allSettled([
        fetch(`${baseUrl}/api/admin/analytics/revenue?timeRange=${timeRange}`, {
          headers: fetchHeaders,
          cache: "no-store",
        }),
        fetch(
          `${baseUrl}/api/admin/analytics/top-dishes?timeRange=${timeRange}`,
          {
            headers: fetchHeaders,
            cache: "no-store",
          }
        ),
        fetch(
          `${baseUrl}/api/admin/analytics/orders-by-type?timeRange=${timeRange}`,
          {
            headers: fetchHeaders,
            cache: "no-store",
          }
        ),
      ]);

    let revenueData: RevenueAnalyticsData = {
      data: [],
      growth: null,
      totalRevenue: 0,
      peakOrderingHour: "N/A",
    };
    if (revenueResult.status === "fulfilled" && revenueResult.value.ok) {
      revenueData =
        unwrapApiData<RevenueAnalyticsData>(await revenueResult.value.json()) ||
        revenueData;
    }

    let topDishesData: TopDishItem[] = [];
    if (topDishesResult.status === "fulfilled" && topDishesResult.value.ok) {
      topDishesData =
        unwrapApiData<TopDishItem[]>(await topDishesResult.value.json()) || [];
    }

    let orderByTypeData: OrdersByTypeItem[] = [];
    if (orderByTypeResult.status === "fulfilled" && orderByTypeResult.value.ok) {
      orderByTypeData =
        unwrapApiData<OrdersByTypeItem[]>(await orderByTypeResult.value.json()) ||
        [];
    }

    const propsForDashboard: BaseDashboardProps = {
      title: "Manager Overview Dashboard",
      timeRange,
      totalRevenue: revenueData.totalRevenue ?? 0,
      growth: revenueData.growth ?? null,
      peakOrderingHour: revenueData.peakOrderingHour ?? "N/A",
      topDish: topDishesData[0] || null,
      chartData: revenueData.data || [],
      topDishes: topDishesData,
      orderByType: orderByTypeData,
      role,
    };

    return <BaseDashboard {...propsForDashboard} />;
  } catch (error) {
    console.error("Manager Dashboard Server Error", error);
    return (
      <div className="p-4 text-destructive">
        Failed to load manager dashboard. Please refresh or try again later.
      </div>
    );
  }
}
