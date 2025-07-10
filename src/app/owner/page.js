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

import {
  ResponsiveContainer,
  BarChart,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
  Bar,
  Line,
  CartesianGrid,
  Legend,
} from "recharts";
import { ChartAreaInteractive } from "@/components/owner/charts/ChartArea";
import { ChartTooltipAdvanced } from "@/components/owner/charts/chart-tooltip-advanced";
import { ChartBarMixed } from "@/components/owner/charts/BarChart";
import { ChartLineDefault } from "@/components/owner/charts/chartLine";
import TopBar from "@/components/owner/topBarOwner";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { getTopDishesThisMonth } from "@/components/owner/analytics/TopDishes";





const chartData = [
  { label: "Cheese Burger", quantity: 320 },
  { label: "Veggie Pizza", quantity: 280 },
  { label: "Shawarma", quantity: 260 },
  { label: "Steak", quantity: 240 },
  { label: "Spaghetti", quantity: 210 },
  { label: "Club Sandwich", quantity: 180 },
]


export default async function OverviewDashboard() {
   const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const topDishes = await getTopDishesThisMonth(6, businessId);
  return (
    <div className=" min-h-screen bg-neutral-50">
      {/* Main Content */}
      <main className="flex-1 px-4 md:px-3 lg:px-5">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 md:gap-2  gap-2 mb-4">
          <Card className="bg-primary border-primary shadow-sm ">
            <CardHeader className="flex items-center justify-between pb-2">
              <CardTitle className="text-sm font-semibold text-white">
                Total Revenue {"week"}
              </CardTitle>
              <DollarSign className="h-5 w-5 text-accent" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-accent">ETB 34,500 </div>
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
              <div className="text-xl font-semibold text-primary">+12.5%</div>
              <p className="text-xs text-muted-foreground">Compared to last week</p>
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
              <div className="text-xl font-medium text-primary">Pasta</div>
              <p className="text-xs text-muted-foreground">120 orders</p>
            </CardContent>
          </Card>
        </div>

        <ChartAreaInteractive />

        {/* Bar Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 mt-4 pb-10">
          {/* Popular Dishes */}
          <ChartTooltipAdvanced />
          <ChartBarMixed chartData={topDishes} />
        </div>
      </main>
    </div>
  );
}
