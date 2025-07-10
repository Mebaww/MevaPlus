"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Mock data
const chartData = [
  { date: "2024-06-01", dineIn: 1200, delivery: 800 },
  { date: "2024-06-02", dineIn: 1350, delivery: 950 },
  { date: "2024-06-03", dineIn: 1100, delivery: 700 },
  { date: "2024-06-04", dineIn: 1450, delivery: 1050 },
  { date: "2024-06-05", dineIn: 1600, delivery: 1200 },
  { date: "2024-06-06", dineIn: 1550, delivery: 980 },
  { date: "2024-06-07", dineIn: 1700, delivery: 1120 },
  { date: "2024-06-08", dineIn: 1800, delivery: 1300 },
  { date: "2024-06-09", dineIn: 1250, delivery: 880 },
  { date: "2024-06-10", dineIn: 1400, delivery: 970 },
  { date: "2024-06-11", dineIn: 1550, delivery: 1100 },
  { date: "2024-06-12", dineIn: 1620, delivery: 1080 },
  { date: "2024-06-13", dineIn: 1750, delivery: 1200 },
  { date: "2024-06-14", dineIn: 1680, delivery: 950 },
  { date: "2024-06-15", dineIn: 1850, delivery: 1300 },
  { date: "2024-06-16", dineIn: 1900, delivery: 1400 },
  { date: "2024-06-17", dineIn: 1750, delivery: 1250 },
  { date: "2024-06-18", dineIn: 1600, delivery: 1100 },
  { date: "2024-06-19", dineIn: 1500, delivery: 1000 },
  { date: "2024-06-20", dineIn: 1700, delivery: 1050 },
  { date: "2024-06-21", dineIn: 1650, delivery: 950 },
  { date: "2024-06-22", dineIn: 1800, delivery: 1200 },
  { date: "2024-06-23", dineIn: 1950, delivery: 1350 },
  { date: "2024-06-24", dineIn: 1550, delivery: 980 },
  { date: "2024-06-25", dineIn: 1720, delivery: 1050 },
  { date: "2024-06-26", dineIn: 1680, delivery: 990 },
  { date: "2024-06-27", dineIn: 1850, delivery: 1180 },
  { date: "2024-06-28", dineIn: 1900, delivery: 1300 },
  { date: "2024-06-29", dineIn: 2000, delivery: 1400 },
  { date: "2024-06-30", dineIn: 2100, delivery: 1500 },
];

const chartConfig = {
  dineIn: {
    label: "Dine In",
    color: "var(--color-accent)",
  },
  delivery: {
    label: "Delivery",
    color: "var(--color-primary)",
  },
};

function groupData(data, range) {
  const grouped = {};
  const formatKey = (date) => {
    const d = new Date(date);
    if (range === "7d") return d.toISOString().split("T")[0]; // daily
    if (range === "30d" || range === "90d")
      return `${d.getFullYear()}-W${getWeekNumber(d)}`; // weekly
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // monthly
  };

  for (const item of data) {
    const key = formatKey(item.date);
    if (!grouped[key]) {
      grouped[key] = { date: key, dineIn: 0, delivery: 0 };
    }
    grouped[key].dineIn += item.dineIn;
    grouped[key].delivery += item.delivery;
  }

  return Object.values(grouped);
}

function getWeekNumber(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return weekNo;
}

export function ChartAreaInteractive() {
  const [timeRange, setTimeRange] = React.useState("90d");

  const referenceDate = new Date("2024-06-30");
  const daysToSubtract = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "180d": 180,
    "365d": 365,
  }[timeRange];

  const startDate = new Date(referenceDate);
  startDate.setDate(startDate.getDate() - daysToSubtract);

  const filtered = chartData.filter(
    (item) => new Date(item.date) >= startDate
  );

  const grouped = groupData(filtered, timeRange);

  return (
    <Card className="pt-0 bg-white dark:bg-card">
      <CardHeader className="flex items-center space-y-0 border-b py-2 sm:flex-row">
        <div className="grid flex-1 gap-0.5">
          <CardTitle>Revenue - Interactive</CardTitle>
          <CardDescription>
            Showing total revenue grouped by{" "}
            {timeRange === "7d"
              ? "day"
              : timeRange === "30d" || timeRange === "90d"
              ? "week"
              : "month"}
          </CardDescription>
        </div>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="hidden w-[160px] rounded-lg sm:ml-auto sm:flex">
            <SelectValue placeholder="Last 3 months" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 3 months</SelectItem>
            <SelectItem value="180d">Last 6 months</SelectItem>
            <SelectItem value="365d">Last 1 year</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent className="px-2 pt-4 sm:px-6">
        <ChartContainer config={chartConfig} className="h-[250px] w-full">
          <AreaChart data={grouped}>
            <defs>
              <linearGradient id="fillDelivery" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.8} />
                <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0.1} />
              </linearGradient>
              <linearGradient id="fillDineIn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.8} />
                <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => value}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => value}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="delivery"
              type="monotone"
              fill="url(#fillDelivery)"
              stroke="var(--color-primary)"
              strokeWidth={2}
            />
            <Area
              dataKey="dineIn"
              type="monotone"
              fill="url(#fillDineIn)"
              stroke="var(--color-accent)"
              strokeWidth={2}
            />
            <ChartLegend content={<ChartLegendContent />} />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
