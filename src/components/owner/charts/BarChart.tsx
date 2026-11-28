"use client";

import React from "react";
import { Bar, BarChart, XAxis, YAxis, Cell } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { TopDishItem } from "@/types/analytics";

export interface ChartBarMixedProps {
  chartData?: TopDishItem[];
  timeRange: string;
  rangeLabel?: string;
  unavailable?: boolean;
}

export function ChartBarMixed({
  chartData = [],
  timeRange,
  rangeLabel = timeRange,
  unavailable = false,
}: ChartBarMixedProps) {
  const data = Array.isArray(chartData) ? chartData : [];
  const hasData = data.length > 0;

  return (
    <Card className="bg-card">
      <CardHeader className="flex justify-between w-full">
        <CardTitle>Popular Dishes</CardTitle>
        <CardDescription>Top-selling dishes</CardDescription>
      </CardHeader>
      <CardContent className="px-3">
        {unavailable ? (
          <div className="h-[250px] w-full flex items-center justify-center text-muted-foreground text-sm">
            Dish sales could not be loaded. Please refresh or try again.
          </div>
        ) : hasData ? (
          <ChartContainer config={{}} className="h-[250px] w-full">
            <BarChart
              data={data}
              layout="vertical"
              barSize={25}
              margin={{ top: 5, right: 20, bottom: 5, left: 20 }}
            >
              <YAxis
                dataKey="label"
                type="category"
                tickLine={false}
                tickMargin={5}
                axisLine={false}
              />
              <XAxis dataKey="quantity" type="number" hide />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
              <Bar
                dataKey="quantity"
                radius={10}
                className="shadow-none"
              >
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill="var(--chart-1)" />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        ) : (
          <div className="h-[250px] w-full flex items-center justify-center text-muted-foreground text-sm">
            No dish sales recorded for this period.
          </div>
        )}
      </CardContent>

      <CardFooter className="flex-col items-center text-sm">
        <div className="flex gap-2 leading-none font-medium">
          <p className="text-muted-foreground">Popular dishes ({rangeLabel})</p>
        </div>
      </CardFooter>
    </Card>
  );
}
