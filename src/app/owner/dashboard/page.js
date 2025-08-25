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
import { getTopDishes } from "@/components/owner/analytics/TopDishes";
import { getOrderTypeAnalytics } from "@/components/owner/analytics/Order-By-Type";
import {
  getRevenueData,
  getPeakOrderingHour,
} from "@/components/owner/analytics/revenue";
import TimeRangeSelector from "@/components/owner/analytics/TimeRangeSelector";
import Link from "next/link";
import {
  format,
  startOfMonth,
  endOfMonth,
  subMonths,
  isWithinInterval,
} from "date-fns";

function calculateRollingGrowth(data, periodLength) {
  if (data.length < periodLength * 2) return null;

  const lastPeriodData = data.slice(-periodLength);
  const lastPeriodTotal = lastPeriodData.reduce(
    (sum, entry) => sum + entry.total,
    0
  );

  const previousPeriodData = data.slice(-periodLength * 2, -periodLength);
  const previousPeriodTotal = previousPeriodData.reduce(
    (sum, entry) => sum + entry.total,
    0
  );

  if (previousPeriodTotal === 0) return null;

  return ((lastPeriodTotal - previousPeriodTotal) / previousPeriodTotal) * 100;
}

function calculateMonthlyGrowth(lastMonthData, prevMonthData) {
  const lastMonthTotal = lastMonthData.reduce(
    (sum, entry) => sum + entry.total,
    0
  );
  const prevMonthTotal = prevMonthData.reduce(
    (sum, entry) => sum + entry.total,
    0
  );
  if (prevMonthTotal === 0) return null;
  return ((lastMonthTotal - prevMonthTotal) / prevMonthTotal) * 100;
}

function groupDataByWeek(data) {
  if (!data || data.length === 0) return [];
  const weeklyData = [];
  let currentWeekTotal = 0;
  let chunkStartIndex = 0;

  for (let i = 0; i < data.length; i++) {
    currentWeekTotal += data[i].total;
    const isChunkEnd = (i + 1) % 7 === 0 || i === data.length - 1;
    if (isChunkEnd) {
      const startDate = new Date(data[chunkStartIndex].date);
      const endDate = new Date(data[i].date);
      const sameMonth = startDate.getMonth() === endDate.getMonth();
      const label = sameMonth
        ? `${format(startDate, "MMM d")}-${format(endDate, "d")}`
        : `${format(startDate, "MMM d")} - ${format(endDate, "MMM d")}`;
      weeklyData.push({
        label,
        total: currentWeekTotal,
        dineIn: data
          .slice(chunkStartIndex, i + 1)
          .reduce((sum, d) => sum + d.dineIn, 0),
        delivery: data
          .slice(chunkStartIndex, i + 1)
          .reduce((sum, d) => sum + d.delivery, 0),
      });
      currentWeekTotal = 0;
      chunkStartIndex = i + 1;
    }
  }
  return weeklyData;
}

function groupDataByMonth(data) {
  if (!data || data.length === 0) return [];
  const monthlyMap = {};
  data.forEach((entry) => {
    const date = new Date(entry.date);
    if (isNaN(date.getTime())) return;
    const key = format(date, "yyyy-MM");
    if (!monthlyMap[key]) {
      monthlyMap[key] = {
        date: entry.date,
        dineIn: 0,
        delivery: 0,
        total: 0,
        label: format(date, "MMM"),
      };
    }
    monthlyMap[key].dineIn += entry.dineIn || 0;
    monthlyMap[key].delivery += entry.delivery || 0;
    monthlyMap[key].total += entry.total || 0;
  });
  return Object.values(monthlyMap).sort(
    (a, b) => new Date(a.date) - new Date(b.date)
  );
}

export default async function OverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const timeRange = (await searchParams)?.timeRange || "7d";

  let fetchTimeRange = timeRange;
  if (timeRange.endsWith("d") && timeRange !== "lastMonth") {
    const days = parseInt(timeRange.replace("d", ""));
    fetchTimeRange = `${days * 2}d`;
  } else if (timeRange === "lastMonth") {
    fetchTimeRange = "90d";
  }

  const [revenueData, topDishes, orderByType, peakOrderingHour] =
    await Promise.all([
      getRevenueData(businessId, fetchTimeRange),
      getTopDishes(6, businessId, timeRange),
      getOrderTypeAnalytics(businessId, timeRange),
      getPeakOrderingHour(businessId, timeRange),
    ]);

  let chartData;
  let totalRevenue;
  let growth;

  if (timeRange === "lastMonth") {
    const now = new Date();
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));
    const prevMonthStart = startOfMonth(subMonths(now, 2));
    const prevMonthEnd = endOfMonth(subMonths(now, 2));

    const lastMonthData = revenueData.filter((d) =>
      isWithinInterval(new Date(d.date), {
        start: lastMonthStart,
        end: lastMonthEnd,
      })
    );
    const prevMonthData = revenueData.filter((d) =>
      isWithinInterval(new Date(d.date), {
        start: prevMonthStart,
        end: prevMonthEnd,
      })
    );

    chartData = groupDataByWeek(lastMonthData);
    totalRevenue = lastMonthData.reduce((sum, entry) => sum + entry.total, 0);
    growth = calculateMonthlyGrowth(lastMonthData, prevMonthData);
  } else {
    const periodLength = parseInt(timeRange.replace("d", ""));
    const rawChartData = revenueData.slice(-periodLength);

    if (timeRange === "7d" || timeRange === "weekly") {
      chartData = rawChartData;
    } else if (timeRange === "30d") {
      chartData = groupDataByWeek(rawChartData);
    } else {
      chartData = groupDataByMonth(rawChartData);
    }

    totalRevenue = rawChartData.reduce((sum, entry) => sum + entry.total, 0);
    growth = calculateRollingGrowth(revenueData, periodLength);
  }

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
                ETB {totalRevenue.toLocaleString()}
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
        <ChartAreaInteractive chartData={chartData} businessId={businessId} />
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
}