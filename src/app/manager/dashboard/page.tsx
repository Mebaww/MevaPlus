import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import BaseDashboard from "@/components/admin/shared/dashboard/baseDashboard";
import type { AuthOptions } from "next-auth";
import type { BaseDashboardProps } from "@/types/analytics";
import { formatTimeRangeLabel, normalizeTimeRange } from "@/lib/analytics-range";
import { loadDashboardAnalytics } from "@/lib/dashboard-data";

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

  try {
    const analyticsNow = new Date();
    const { revenue, topDishes, ordersByType, errors } =
      await loadDashboardAnalytics(restaurantId, timeRange, analyticsNow);

    const propsForDashboard: BaseDashboardProps = {
      title: "Manager Overview Dashboard",
      timeRange,
      rangeLabel: formatTimeRangeLabel(timeRange, analyticsNow),
      totalRevenue: revenue?.totalRevenue,
      growth: revenue?.growth,
      peakOrderingHour: revenue?.peakOrderingHour,
      topDish: topDishes?.[0] ?? null,
      chartData: revenue?.data ?? [],
      topDishes: topDishes ?? [],
      orderByType: ordersByType ?? [],
      role,
      panelErrors: errors,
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
