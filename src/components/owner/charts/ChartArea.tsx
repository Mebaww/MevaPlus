"use client";

import React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartConfig,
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
import { formatMoney } from "@/lib/money";
import {
  getTimeRangeGranularity,
  normalizeTimeRange,
} from "@/lib/analytics-range";
import type { RevenueChartPoint } from "@/types/analytics";

const chartConfig: ChartConfig = {
  dineIn: { label: "Dine In", color: "var(--color-chart-1)" },
  delivery: { label: "Delivery", color: "var(--color-chart-2)" },
  total: { label: "Total Revenue", color: "var(--color-chart-3)" },
};

export interface ChartAreaInteractiveProps {
  chartData?: RevenueChartPoint[];
  unavailable?: boolean;
}

export function ChartAreaInteractive({
  chartData = [],
  unavailable = false,
}: ChartAreaInteractiveProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTimeRange = normalizeTimeRange(searchParams.get("timeRange"));

  const granularity = getTimeRangeGranularity(currentTimeRange);

  const handleTimeRangeChange = (newRange: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("timeRange", normalizeTimeRange(newRange));
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const hasData =
    Array.isArray(chartData) &&
    chartData.some(
      (point) => (point.dineIn ?? 0) !== 0 || (point.delivery ?? 0) !== 0
    );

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
            <SelectValue placeholder="Time range" />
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
        {unavailable ? (
          <div className="h-[250px] w-full flex items-center justify-center text-muted-foreground text-sm">
            Revenue data could not be loaded. Please refresh or try again.
          </div>
        ) : hasData ? (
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
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={12}
                minTickGap={24}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `ETB ${Number(v || 0).toLocaleString()}`}
                domain={[0, "auto"]}
              />

              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) => String(value)}
                    indicator="dot"
                    nameKey={{
                      dineIn: "Dine In",
                      delivery: "Delivery",
                      total: "Total Revenue",
                    }}
                    valueFormatter={(value) => formatMoney(value as number | string)}
                  />
                }
              />

              <Area
                dataKey="dineIn"
                type="monotone"
                fill="url(#fillDineIn)"
                stroke="var(--color-chart-1)"
                strokeWidth={2}
              />
              <Area
                dataKey="delivery"
                type="monotone"
                fill="url(#fillDelivery)"
                stroke="var(--color-chart-2)"
                strokeWidth={2}
              />
              <Area
                dataKey="total"
                type="monotone"
                fill="url(#fillTotal)"
                stroke="var(--color-chart-3)"
                strokeWidth={2}
              />

              <ChartLegend content={<ChartLegendContent />} />
            </AreaChart>
          </ChartContainer>
        ) : (
          <div className="h-[250px] w-full flex items-center justify-center text-muted-foreground text-sm">
            No revenue recorded for this time range.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
