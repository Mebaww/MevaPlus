import { TrendingUp, Clock, DollarSign, Utensils } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartAreaInteractive } from "@/components/owner/charts/ChartArea";
import { ChartTooltipAdvanced } from "@/components/owner/charts/chart-tooltip-advanced";
import { ChartBarMixed } from "@/components/owner/charts/BarChart";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { getTopDishes } from "@/components/owner/analytics/TopDishes";
import { getOrderTypeAnalytics } from "@/components/owner/analytics/Order-By-Type";
import { getRevenueData } from "@/components/owner/analytics/revenue";
import TimeRangeSelector from "@/components/owner/analytics/TimeRangeSelector";
import Link from "next/link";

/**
 * Calculates the percentage growth for a given time period.
 * Compares the total revenue of the current period to the previous, equal-length period.
 *
 * @param {Array} data The array of revenue data objects, sorted by date.
 * @param {string} timeRange The time range string (e.g., "7d", "30d", "90d").
 * @returns {number | null} The growth percentage or null if not enough data is available.
 */
function calculateGrowth(data, timeRange) {
  // Parse the timeRange string to get the number of days for the period
  const periodLength = parseInt(timeRange.replace("d", ""));

  // A comparison requires data for two full periods.
  // We need to fetch at least double the period length of data to make a comparison.
  if (data.length < periodLength * 2) {
    return null; // Not enough data to compare two periods
  }

  // Slice the data to get the current period's data
  const lastPeriodData = data.slice(-periodLength);
  const lastPeriodTotal = lastPeriodData.reduce((sum, entry) => sum + entry.total, 0);

  // Slice the data to get the previous period's data
  const previousPeriodData = data.slice(-periodLength * 2, -periodLength);
  const previousPeriodTotal = previousPeriodData.reduce((sum, entry) => sum + entry.total, 0);

  // Handle cases where the previous period had zero revenue
  if (previousPeriodTotal === 0) {
    if (lastPeriodTotal === 0) {
      return 0; // No change from zero
    }
    return null; // Infinite growth, handled by showing "N/A"
  }

  return ((lastPeriodTotal - previousPeriodTotal) / previousPeriodTotal) * 100;
}

export default async function OverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  // Handle unauthorized access
  if (session?.user?.role !== "owner") {
    return (
      <div className="min-h-screen bg-neutral-50 flex-col flex items-center justify-center">
        <p className="text-xl text-red-600">Unauthorized Access</p>
        <Link href="/login" className="text-blue-500 hover:underline">
          Go to Login
        </Link>
      </div>
    );
  }

  // A more robust way to get searchParams.timeRange to avoid a Next.js warning
  // without using direct destructuring or property access in a way that might be flagged.
  const timeRange = searchParams?.timeRange || "7d";

  // Fetch all necessary data for the dashboard
  // NOTE: getRevenueData must return data for at least 2x the period length for a valid comparison
  const revenueData = await getRevenueData(businessId, timeRange);
  const topDishes = await getTopDishes(6, businessId, timeRange);
  const orderByType = await getOrderTypeAnalytics(businessId, timeRange);

  // Calculate total revenue and growth
  const totalRevenue = revenueData.reduce((sum, entry) => sum + entry.total, 0);
  const growth = calculateGrowth(revenueData, timeRange);

  // Get the most ordered dish for display
  const topDish = topDishes?.[0];

  return (
    <div className="min-h-screen bg-neutral-50">
      <main className="flex-1 px-4 md:px-3 lg:px-5">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-800">
            Overview Dashboard
          </h1>
          {/* Component to select the time range */}
          <TimeRangeSelector />
        </div>

        {/* Top-level summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 md:gap-2 gap-2 mb-4">
          {/* Total Revenue Card */}
          <Card className="bg-primary border-primary shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-white">
                Total Revenue ({timeRange})
              </CardTitle>
              <DollarSign className="h-5 w-5 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-accent">
                ETB {totalRevenue.toLocaleString()}
              </div>
              <p className="text-xs text-neutral-200">
                Includes dine-in and delivery
              </p>
            </CardContent>
          </Card>

          {/* Revenue Growth Card */}
          <Card className="bg-white border shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-primary">
                Revenue Growth
              </CardTitle>
              <TrendingUp className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-primary">
                {growth === null
                  ? "N/A"
                  : growth === Infinity
                  ? "∞"
                  : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`}
              </div>
              <p className="text-xs text-muted-foreground">
                {growth === null
                  ? "Not enough data to calculate growth"
                  : "Compared to previous period"}
              </p>
            </CardContent>
          </Card>

          {/* Peak Ordering Hour Card (static) */}
          <Card className="bg-white border shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-primary">
                Peak Ordering Hour
              </CardTitle>
              <Clock className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-medium text-primary">1PM - 2PM</div>
              <p className="text-xs text-muted-foreground">
                Most active customer window
              </p>
            </CardContent>
          </Card>

          {/* Most Ordered Dish Card */}
          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-primary">
                Most Ordered Dish
              </CardTitle>
              <Utensils className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-medium text-primary">
                {topDish?.label ?? "N/A"}
              </div>
              <p className="text-xs text-muted-foreground">
                {topDish?.quantity ?? 0} orders
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Interactive Charts */}
        <ChartAreaInteractive chartData={revenueData} businessId={businessId} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mt-4 pb-10">
          <ChartTooltipAdvanced
            timeRange={timeRange}
            chartData={orderByType.map((item) => ({
              label: item.period,
              dineIn: item.dineIn ?? item.dine_in ?? item.dine_In ?? 0,
              delivery: item.delivery ?? item.Delivery ?? 0,
            }))}
          />
          <ChartBarMixed chartData={topDishes} />
        </div>
      </main>
    </div>
  );
}
