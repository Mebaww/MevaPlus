import {
  TrendingUp,
  Clock,
  DollarSign,
  Utensils,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartAreaInteractive } from "@/components/owner/charts/ChartArea";
import { ChartTooltipAdvanced } from "@/components/owner/charts/chart-tooltip-advanced";
import { ChartBarMixed } from "@/components/owner/charts/BarChart";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import TimeRangeSelector from "@/components/owner/analytics/TimeRangeSelector";
import Link from "next/link";
import { subMonths, format } from "date-fns";
import { headers } from "next/headers";

// Utility function to get the API URL
function getApiUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export default async function OverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;
  const timeRange = searchParams?.timeRange || "7d";
  const baseUrl = getApiUrl();

  if (!baseUrl) {
    return <div>Error: API URL is not configured.</div>;
  }

  const requestHeaders = headers();
  const fetchHeaders = new Headers(requestHeaders);

  if (!businessId) {
    return <div>Error: Business ID not found. Please log in again.</div>;
  }

  try {
    const [revenueResponse, topDishesResponse, orderByTypeResponse] = await Promise.all([
      fetch(`${baseUrl}/api/admin/analytics/revenue?timeRange=${timeRange}`, { headers: fetchHeaders }),
      fetch(`${baseUrl}/api/admin/analytics/top-dishes?timeRange=${timeRange}`, { headers: fetchHeaders }),
      fetch(`${baseUrl}/api/admin/analytics/orders-by-type?timeRange=${timeRange}`, { headers: fetchHeaders }),
    ]);

    // Check if all responses are okay before trying to parse JSON
    if (!revenueResponse.ok || !topDishesResponse.ok || !orderByTypeResponse.ok) {
      throw new Error("Failed to fetch data from one or more endpoints.");
    }

    // Correctly get the JSON data directly from the responses
    const revenueData = await revenueResponse.json();
    const topDishesData = await topDishesResponse.json();
    const orderByTypeData = await orderByTypeResponse.json();

    // Now, destructure the properties you need from the data objects
    const { data: chartData, growth, totalRevenue, peakOrderingHour } = revenueData;
    const topDishes = topDishesData || [];
    const orderByType = orderByTypeData || [];

    const topDish = topDishes?.[0];
    const isGrowthAvailable = growth !== null && growth !== undefined;
    const isPositive = isGrowthAvailable && isFinite(growth) && growth > 0;
    const isNegative = isGrowthAvailable && isFinite(growth) && growth < 0;
    const growthText = !isGrowthAvailable
      ? "N/A"
      : !isFinite(growth)
      ? "∞"
      : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`;
    const growthColorClass = !isGrowthAvailable
      ? "text-foreground"
      : isPositive
      ? "text-emerald-600 dark:text-emerald-700"
      : isNegative
      ? "text-rose-600 dark:text-rose-400"
      : "text-muted-foreground";

    return (
      <div className="bg-background">
        <main className="flex-1 px-4 md:px-3 lg:px-5">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">
              Overview Dashboard
            </h1>
            <TimeRangeSelector />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 md:gap-2 gap-2 mb-4">
            <Card className="bg-card shadow-sm">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold text-card-foreground">
                  Total Revenue (
                  {timeRange === "lastMonth"
                    ? format(subMonths(new Date(), 1), "MMMM")
                    : timeRange}
                  )
                </CardTitle>
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">
                  ETB {totalRevenue?.toLocaleString() ?? 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Includes dine-in and delivery
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card shadow-sm">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold ">
                  Revenue Growth
                </CardTitle>
                {isPositive && (
                  <span className="inline-flex items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 h-7 w-7">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                )}
                {isNegative && (
                  <span className="inline-flex items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 h-7 w-7">
                    <ArrowDownRight className="h-4 w-4" />
                  </span>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <div className={`text-xl font-semibold ${growthColorClass}`}>
                    {growthText}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {!isGrowthAvailable
                    ? "Not enough data"
                    : timeRange === "lastMonth"
                    ? "Compared to previous month"
                    : "Compared to previous period"}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card border shadow-sm">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold text-card-foreground">
                  Peak Ordering Hour
                </CardTitle>
                <Clock className="h-5 w-5 text-card-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-xl font-medium text-foreground">
                  {peakOrderingHour}
                </div>
                <p className="text-xs text-muted-foreground">
                  Most active customer window
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card border shadow-sm">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-card-foreground">
                  Most Ordered Dish
                </CardTitle>
                <Utensils className="h-5 w-5 text-card-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-xl font-medium text-accent-foreground">
                  {topDish?.label ?? "N/A"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {topDish?.quantity ?? 0} orders
                </p>
              </CardContent>
            </Card>
          </div>
          <ChartAreaInteractive chartData={chartData} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mt-4 pb-10">
            <ChartTooltipAdvanced
              timeRange={timeRange}
              chartData={orderByType.map((item) => ({
                label: item.period,
                dineIn: item.dineIn || 0,
                delivery: item.delivery || 0,
              }))}
            />
            <ChartBarMixed chartData={topDishes} timeRange={timeRange} />
          </div>
        </main>
      </div>
    );
  } catch (error) {
    console.error("Dashboard data fetch error:", error);
    return <div>Error loading dashboard data. Please try again later.</div>;
  }
}