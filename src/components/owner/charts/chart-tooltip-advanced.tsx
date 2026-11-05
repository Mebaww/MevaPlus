"use client";

import React from "react";
import { Bar, BarChart, XAxis } from "recharts";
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
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const chartConfig: ChartConfig = {
  dineIn: {
    label: "Dine-In",
    color: "var(--chart-1)",
  },
  delivery: {
    label: "Delivery",
    color: "var(--color-secondary)",
  },
};

export interface OrderByTypeChartItem {
  label: string;
  dineIn: number;
  delivery: number;
}

export interface ChartTooltipAdvancedProps {
  chartData?: OrderByTypeChartItem[];
  timeRange: string;
  rangeLabel?: string;
  unavailable?: boolean;
}

export function ChartTooltipAdvanced({
  chartData = [],
  timeRange,
  rangeLabel = timeRange,
  unavailable = false,
}: ChartTooltipAdvancedProps) {
  const hasData =
    Array.isArray(chartData) &&
    chartData.some(
      (item) => (item.dineIn ?? 0) !== 0 || (item.delivery ?? 0) !== 0
    );

  return (
    <Card className="bg-card">
      <CardHeader>
        <CardTitle>Items Ordered by Type ({rangeLabel})</CardTitle>
        <CardDescription>Stacked chart of dine-in and delivery items.</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        {unavailable ? (
          <div className="h-[200px] w-full flex items-center justify-center text-muted-foreground text-sm">
            Order distribution could not be loaded. Please refresh or try again.
          </div>
        ) : hasData ? (
          <ChartContainer config={chartConfig}>
            <BarChart accessibilityLayer data={chartData}>
              <XAxis
                dataKey="label"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                height={40}
              />
              <Bar
                dataKey="dineIn"
                stackId="a"
                barSize={40}
                fill="var(--chart-1)"
                radius={[0, 0, 4, 4]}
              />
              <Bar
                dataKey="delivery"
                stackId="a"
                fill="var(--color-secondary)"
                radius={[4, 4, 0, 0]}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    hideLabel
                    className="w-[180px] flex wrap-anywhere"
                    formatter={(value, name, item, index) => (
                      <>
                        <div
                          className="h-2 w-2 shrink-0 rounded-[2px]"
                          style={{
                            backgroundColor:
                              chartConfig[String(name)]?.color || "var(--chart-1)",
                          }}
                        />
                        {chartConfig[String(name)]?.label || String(name)}
                        <div className="text-foreground ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums">
                          {value}
                          <span className="text-muted-foreground dark:text-white font-normal">
                            Items
                          </span>
                        </div>
                        {index === 1 && (
                          <div className="text-foreground mt-1.5 flex basis-full items-center border-t pt-1.5 text-xs font-medium">
                            Total
                            <div className="text-foreground ml-auto flex items-baseline gap-0.5 font-mono font-medium tabular-nums">
                              {(Number(item?.payload?.dineIn) || 0) +
                                (Number(item?.payload?.delivery) || 0)}
                              <span className="text-muted-foreground dark:text-white font-normal">
                                Items
                              </span>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  />
                }
                cursor={false}
                defaultIndex={chartData.length > 0 ? chartData.length - 1 : undefined}
              />
            </BarChart>
          </ChartContainer>
        ) : (
          <div className="h-[200px] w-full flex items-center justify-center text-muted-foreground text-sm">
            No order distribution recorded for this time range.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
