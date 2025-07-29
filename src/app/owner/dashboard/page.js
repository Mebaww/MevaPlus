import {
  LayoutDashboard,
  BarChart3,
  PieChart,
  Settings,
  Users,
  TrendingUp,
  Clock,
  DollarSign,
  Utensils,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartAreaInteractive } from "@/components/owner/charts/ChartArea";
import { ChartTooltipAdvanced } from "@/components/owner/charts/chart-tooltip-advanced";
import { ChartBarMixed } from "@/components/owner/charts/BarChart";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { getTopDishesThisMonth } from "@/components/owner/analytics/TopDishes";
import { getOrderTypeAnalytics } from "@/components/owner/analytics/Order-By-Type";
import { getRevenueData } from "@/components/owner/analytics/revenue";
import TimeRangeSelector from "@/components/owner/analytics/TimeRangeSelector";
import Link from "next/link";
// Modify the function signature to accept searchParams
export default async function OverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  if (session?.user?.role !== "owner") {
    return (
      <div className="min-h-screen bg-neutral-50 flex-col flex items-center justify-center">
        <p className="text-xl text-red-600">
          Unauthorized Access
        </p>
        <Link href="/login" className="text-blue-500 hover:underline">Go to Login</Link>
      </div>
      
    );
  }
  const timeRange =  searchParams?.timeRange || "90d";

  //  Data Fetch on Server, based on timeRange from URL 
  const revenueData = await getRevenueData(businessId, timeRange);
  const topDishes = await getTopDishesThisMonth(6, businessId);
  const OrderbyType = await getOrderTypeAnalytics(businessId, timeRange);
  const totalRevenue = revenueData.reduce((sum, entry) => {
    return sum + (entry.dineIn || 0) + (entry.delivery || 0);
  }, 0);
  const lastWeek = revenueData.at(-1);
  const prevWeek = revenueData.at(-2);

  const lastWeekRevenue = (lastWeek?.dineIn || 0) + (lastWeek?.delivery || 0);
  const prevWeekRevenue = (prevWeek?.dineIn || 0) + (prevWeek?.delivery || 0);

  const growth =
    prevWeekRevenue === 0
      ? 0
      : ((lastWeekRevenue - prevWeekRevenue) / prevWeekRevenue) * 100;
  const topDish = topDishes?.[0];
  return (
    <div className=" min-h-screen bg-neutral-50">
      {/* Main Content */}
      <main className="flex-1 px-4 md:px-3 lg:px-5">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-800 ">
            Overview Dashboard
          </h1>
          <TimeRangeSelector />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 md:gap-2  gap-2 mb-4">
          <Card className="bg-primary border-primary shadow-sm ">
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
          <Card className="bg-white border  shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-primary">
                Revenue Growth
              </CardTitle>
              <TrendingUp className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-primary">
                {" "}
                {growth > 0 ? "+" : ""}
                {growth.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">
                Compared to last week
              </p>
            </CardContent>
          </Card>

          <Card className="bg-white border  shadow-sm">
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

          <Card className="bg-white border border-gray-200 shadow-sm">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-primary">
                Most Ordered Dish
              </CardTitle>
              <Utensils className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-xl font-medium text-primary">
                {topDish?.label}
              </div>
              <p className="text-xs text-muted-foreground">
                {topDish?.quantity} orders
              </p>
            </CardContent>
          </Card>
        </div>
        <ChartAreaInteractive chartData={revenueData} businessId={businessId} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mt-4 pb-10">
          <ChartTooltipAdvanced
            chartData={OrderbyType.map((item) => ({
              label: item.period,
              dineIn: item.dine_In,
              delivery: item.Delivery,
            }))}
          />
          <ChartBarMixed chartData={topDishes} />
        </div>
      </main>
    </div>
  );
}
