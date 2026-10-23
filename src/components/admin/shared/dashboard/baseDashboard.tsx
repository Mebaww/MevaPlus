"use client";

import React from "react";
import DashBoardCards from "./dashboardCard";
import { ChartAreaInteractive } from "@/components/owner/charts/ChartArea";
import { ChartTooltipAdvanced } from "@/components/owner/charts/chart-tooltip-advanced";
import { ChartBarMixed } from "@/components/owner/charts/BarChart";
import TimeRangeSelector from "@/components/owner/analytics/TimeRangeSelector";
import type { BaseDashboardProps } from "@/types/analytics";

export default function BaseDashboard({
  title,
  timeRange,
  totalRevenue = 0,
  growth = null,
  peakOrderingHour = "N/A",
  topDish = null,
  chartData = [],
  orderByType = [],
  topDishes = [],
  role,
}: BaseDashboardProps) {
  return (
    <div className="bg-background">
      <main className="flex-1 px-4 md:px-3 lg:px-5">
        <div className="md:flex sm:items-center pb-4 justify-between">
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          <TimeRangeSelector />
        </div>

        <DashBoardCards
          timeRange={timeRange}
          totalRevenue={totalRevenue}
          growth={growth}
          role={role}
          peakOrderingHour={peakOrderingHour}
          topDish={topDish}
        />

        <ChartAreaInteractive chartData={chartData} />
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
