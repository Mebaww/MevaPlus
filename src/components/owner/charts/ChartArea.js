"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";

const chartConfig = {
  dineIn: { label: "Dine In", color: "var(--color-chart-1)" },
  delivery: { label: "Delivery", color: "var(--color-chart-2)" },
  total: { label: "Total Revenue", color: "var(--color-chart-3)" },
};

export function ChartAreaInteractive({ chartData }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTimeRange = searchParams.get("timeRange") || "7d";
  const granularity =
    currentTimeRange === "7d" || currentTimeRange === "lastMonth"
      ? "day"
      : currentTimeRange === "30d"
        ? "week"
        : "month";

  const handleTimeRangeChange = (newRange) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("timeRange", newRange);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  return (
    <Card className="pt-0 bg-card border text-card-foreground">
      <CardHeader className="flex items-center space-y-0 border-b dark:border-none py-2 sm:flex-row">
        <div className="grid flex-1 gap-0.5">
          <CardTitle>Revenue - Interactive</CardTitle>
          <CardDescription>
            Showing total revenue grouped by {granularity}
          </CardDescription>
        </div>
        <Select
          value={currentTimeRange}
          onValueChange={handleTimeRangeChange}
        >
          <SelectTrigger className="hidden w-[160px] rounded-lg sm:ml-auto sm:flex">
            <SelectValue placeholder="Last 3 months" />
          </SelectTrigger>
          <SelectContent className="rounded-xl dark:bg-[#000] dark:border-none dark:text-white">
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="lastMonth">Last Month</SelectItem>
            <SelectItem value="90d">Last 3 months</SelectItem>
            <SelectItem value="180d">Last 6 months</SelectItem>
            <SelectItem value="365d">Last 1 year</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent className="px-2 pt-4 sm:px-6">
        {chartData && chartData.length > 0 ? (
          <ChartContainer config={chartConfig} className="h-[250px] w-full">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="fillDelivery" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="15%" stopColor="var(--color-chart-2)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-chart-2)" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id="fillDineIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-chart-1)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-chart-1)" stopOpacity={0.1} />
                </linearGradient>
                <linearGradient id="fillTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-chart-3)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-chart-3)" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={12} minTickGap={30} />
              <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `ETB ${v}`} domain={["auto", "auto"]} />
              
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) => value}
                    indicator="dot"
                    nameKey={{
                      dineIn: "Dine In",
                      delivery: "Delivery",
                      total: "Total Revenue",
                    }}
                    valueFormatter={(value) => `ETB ${parseFloat(value).toFixed(2)}`}
                  />
                }
              />

             
              <Area dataKey="dineIn" type="monotone" fill="url(#fillDineIn)" stroke="var(--color-chart-1)" strokeWidth={2} />
              <Area dataKey="delivery" type="monotone" fill="url(#fillDelivery)" stroke="var(--color-chart-2)" strokeWidth={2} />
              <Area dataKey="total" type="monotone" fill="url(#fillTotal)" stroke="var(--color-chart-3)" strokeWidth={2} />

              <ChartLegend content={<ChartLegendContent />} />
            </AreaChart>
          </ChartContainer>
        ) : (
          <div className="h-[250px] w-full flex items-center justify-center text-gray-500">
            No data available for this range.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
