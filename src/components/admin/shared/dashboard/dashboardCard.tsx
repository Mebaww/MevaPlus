"use client";

import React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  DollarSign,
  Utensils,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/money";
import type { DashboardCardProps } from "@/types/analytics";

const DashBoardCards: React.FC<DashboardCardProps> = ({
  timeRange,
  rangeLabel,
  totalRevenue,
  growth,
  peakOrderingHour,
  topDish,
  revenueUnavailable = false,
  topDishUnavailable = false,
}) => {
  const isGrowthAvailable =
    !revenueUnavailable && growth !== null && growth !== undefined;
  const isPositive = isGrowthAvailable && isFinite(growth) && growth > 0;
  const isNegative = isGrowthAvailable && isFinite(growth) && growth < 0;

  const growthText = revenueUnavailable
    ? "Unavailable"
    : !isGrowthAvailable
      ? "N/A"
      : !isFinite(growth)
        ? "∞"
        : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`;

  const growthColorClass = revenueUnavailable
    ? "text-muted-foreground"
    : !isGrowthAvailable
      ? "text-foreground"
      : isPositive
        ? "text-emerald-600 dark:text-emerald-600"
        : isNegative
          ? "text-rose-600 dark:text-rose-400"
          : "text-muted-foreground";

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 md:gap-2 gap-2 mb-3">
      {/* Revenue Card */}
      <Card className="bg-card shadow-sm">
        <CardHeader className="flex items-center justify-between pb-2">
          <CardTitle className="text-sm font-semibold text-card-foreground">
            Total Revenue ({rangeLabel})
          </CardTitle>
          <DollarSign className="h-5 w-5 text-emerald-600" />
        </CardHeader>
        <CardContent className="flex flex-col items-start">
          <div
            className={`text-2xl font-bold ${
              revenueUnavailable ? "text-muted-foreground" : "text-emerald-600"
            }`}
          >
            {revenueUnavailable
              ? "Unavailable"
              : formatMoney(totalRevenue ?? 0)}
          </div>
          <p className="text-xs text-muted-foreground">
            {revenueUnavailable
              ? "Revenue data could not be loaded"
              : "Includes dine-in and delivery"}
          </p>
        </CardContent>
      </Card>

      {/* Growth Card */}
      <Card className="bg-card shadow-sm">
        <CardHeader className="flex items-center justify-between pb-2">
          <CardTitle className="text-sm font-semibold text-card-foreground">
            Revenue Growth
          </CardTitle>
          {isPositive && <ArrowUpRight className="h-5 w-5 text-emerald-600" />}
          {isNegative && <ArrowDownRight className="h-5 w-5 text-rose-600" />}
        </CardHeader>
        <CardContent className="flex flex-col items-start">
          <div className={`text-2xl font-bold ${growthColorClass}`}>
            {growthText}
          </div>
          <p className="text-xs text-muted-foreground">
            {revenueUnavailable
              ? "Revenue data could not be loaded"
              : !isGrowthAvailable
                ? "Not enough data"
                : timeRange === "lastMonth"
                  ? "Compared to previous month"
                  : "Compared to previous period"}
          </p>
        </CardContent>
      </Card>

      {/* Peak Hour Card */}
      <Card className="bg-card shadow-sm">
        <CardHeader className="flex items-center justify-between pb-2">
          <CardTitle className="text-sm font-semibold text-card-foreground">
            Peak Ordering Hour
          </CardTitle>
          <Clock className="h-5 w-5 text-card-foreground" />
        </CardHeader>
        <CardContent className="flex flex-col items-start">
          <div
            className={`text-2xl font-bold ${
              revenueUnavailable ? "text-muted-foreground" : "text-emerald-600"
            }`}
          >
            {revenueUnavailable ? "Unavailable" : (peakOrderingHour ?? "N/A")}
          </div>
          <p className="text-xs text-muted-foreground">
            {revenueUnavailable
              ? "Order activity could not be loaded"
              : "Most active customer window"}
          </p>
        </CardContent>
      </Card>

      {/* Top Dish Card */}
      <Card className="bg-card shadow-sm">
        <CardHeader className="flex items-center justify-between pb-2">
          <CardTitle className="text-sm font-semibold text-card-foreground">
            Most Ordered Dish
          </CardTitle>
          <Utensils className="h-5 w-5 text-card-foreground" />
        </CardHeader>
        <CardContent className="flex flex-col items-start">
          <div
            className={`text-2xl font-bold ${
              topDishUnavailable ? "text-muted-foreground" : "text-emerald-600"
            }`}
          >
            {topDishUnavailable ? "Unavailable" : (topDish?.label ?? "N/A")}
          </div>
          <p className="text-xs text-muted-foreground">
            {topDishUnavailable
              ? "Dish sales could not be loaded"
              : `${topDish?.quantity ?? 0} items sold`}
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default DashBoardCards;
