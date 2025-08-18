import { TrendingUp, Clock, DollarSign, Utensils } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartAreaInteractive } from "@/components/owner/charts/ChartArea";
import { ChartTooltipAdvanced } from "@/components/owner/charts/chart-tooltip-advanced";
import { ChartBarMixed } from "@/components/owner/charts/BarChart";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/authOptions";
import { getTopDishes } from "@/components/owner/analytics/TopDishes";
import { getOrderTypeAnalytics } from "@/components/owner/analytics/Order-By-Type";
import { getRevenueData, getPeakOrderingHour } from "@/components/owner/analytics/revenue";
import TimeRangeSelector from "@/components/owner/analytics/TimeRangeSelector";
import Link from "next/link";

function calculateGrowth(data, timeRange) {
  const periodLength = parseInt(timeRange.replace("d", ""));
  if (data.length < periodLength * 2) {
    return null;
  }
  const lastPeriodData = data.slice(-periodLength);
  const lastPeriodTotal = lastPeriodData.reduce((sum, entry) => sum + entry.total, 0);

  const previousPeriodData = data.slice(-periodLength * 2, -periodLength);
  const previousPeriodTotal = previousPeriodData.reduce((sum, entry) => sum + entry.total, 0);

  if (previousPeriodTotal === 0) {
    return lastPeriodTotal === 0 ? 0 : null;
  }
  return ((lastPeriodTotal - previousPeriodTotal) / previousPeriodTotal) * 100;
}

// Helper function to group daily data into weeks
function groupDataByWeek(data) {
  const weeklyData = [];
  let currentWeekTotal = 0;
  let weekCounter = 1;

  for (let i = 0; i < data.length; i++) {
    currentWeekTotal += data[i].total;
    if ((i + 1) % 7 === 0 || i === data.length - 1) {
      weeklyData.push({
        label: `Week ${weekCounter}`,
        total: currentWeekTotal,
      });
      currentWeekTotal = 0;
      weekCounter++;
    }
  }
  return weeklyData;
}
function groupDataByMonth(data) {
  const monthlyMap = {};

  data.forEach((entry) => {
    const date = new Date(entry.date);
    if (isNaN(date.getTime())) return;

    const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '2'); // YYYY-MM

    if (!monthlyMap[key]) {
      monthlyMap[key] = {
        date: entry.date,
        dineIn: 0,
        delivery: 0,
        total: 0,
        label: date.toLocaleString('default', { month: 'short' }), // "Jan", "Feb", ...
      };
    }

    monthlyMap[key].dineIn += entry.dineIn || 0;
    monthlyMap[key].delivery += entry.delivery || 0;
    monthlyMap[key].total += entry.total || 0;
  });

  // Sort months chronologically
  const sorted = Object.values(monthlyMap).sort((a, b) => new Date(a.date) - new Date(b.date));

  return sorted;
}


export default  async function OverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const timeRange = searchParams?.timeRange || "7d";

  let periodLength;
  switch (timeRange) {
    case "7d":
      periodLength = 7;
      break;
    case "30d":
      periodLength = 30;
      break;
    case "90d":
      periodLength = 90;
      break;
    case "180d":
      periodLength = 180;
      break;
    case "365d":
      periodLength = 365;
      break;
    default:
      periodLength = 7;
  }

  const comparisonPeriod = `${periodLength * 2}d`;
  const [revenueData, topDishes, orderByType, peakOrderingHour] = await Promise.all([
    getRevenueData(businessId, comparisonPeriod),
    getTopDishes(6, businessId, timeRange),
    getOrderTypeAnalytics(businessId, timeRange),
    getPeakOrderingHour(businessId, timeRange),
  ]);
  
  const rawChartData = revenueData.slice(-periodLength);
  
  let chartData;
  if (timeRange === "7d") {
    chartData = rawChartData;
  } else if (timeRange === "30d") {
    chartData = groupDataByWeek(rawChartData);
  } else {
    // For 90d, 180d, 365d, etc. we group by month
    chartData = groupDataByMonth(rawChartData);
  }
  
  const totalRevenue = chartData.reduce((sum, entry) => sum + entry.total, 0);
  const growth = calculateGrowth(revenueData, timeRange);

  const topDish = topDishes?.[0];
  console.log(revenueData)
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
          <Card className="bg-primary border-primary shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-white">
                Total Revenue ({timeRange})
              </CardTitle>
              <DollarSign className="h-5 w-5 text-secondary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-secondary">
                ETB {totalRevenue.toLocaleString()}
              </div>
              <p className="text-xs text-neutral-200">
                Includes dine-in and delivery
              </p>
            </CardContent>
          </Card>

          <Card className="bg-card shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-card-foreground">
                Revenue Growth
              </CardTitle>
              <TrendingUp className="h-5 w-5 text-card-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-card-foreground">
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

          <Card className="bg-card border shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-card-foreground">
                Peak Ordering Hour
              </CardTitle>
              <Clock className="h-5 w-5 text-card-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-medium text-card-foreground">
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