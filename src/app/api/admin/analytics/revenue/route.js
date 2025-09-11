import {
  isWithinInterval,
  subMonths,
  startOfMonth,
  endOfMonth,
  endOfDay,
  format,
  startOfWeek,
  endOfWeek,
  setISOWeek,
  setISOWeekYear,
  getISOWeekYear,
  getISOWeek,
  addDays,
  addWeeks,
  addMonths,
  subDays,
  subWeeks,
} from "date-fns";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { toZonedTime } from "date-fns-tz";

function calculateGrowth(data, timeRange) {
  const timeZone = "Africa/Addis_Ababa";
  if (timeRange === "lastMonth") {
    const now = new Date();
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));
    const prevMonthStart = startOfMonth(subMonths(now, 2));
    const prevMonthEnd = endOfMonth(subMonths(now, 2));

    const lastMonthData = data.filter((d) =>
      isWithinInterval(new Date(d.date), {
        start: lastMonthStart,
        end: lastMonthEnd,
      })
    );
    const prevMonthData = data.filter((d) =>
      isWithinInterval(new Date(d.date), {
        start: prevMonthStart,
        end: prevMonthEnd,
      })
    );

    const lastMonthTotal = lastMonthData.reduce(
      (sum, entry) => sum + entry.total,
      0
    );
    const prevMonthTotal = prevMonthData.reduce(
      (sum, entry) => sum + entry.total,
      0
    );

    if (prevMonthTotal === 0) {
      return null;
    }
    return ((lastMonthTotal - prevMonthTotal) / prevMonthTotal) * 100;
  } else {
    const periodLength = parseInt(timeRange.replace(/[d,w,m]/, ""));
    if (data.length < periodLength * 2) {
      return null;
    }
    const lastPeriodData = data.slice(-periodLength);
    const previousPeriodData = data.slice(-periodLength * 2, -periodLength);

    const lastPeriodTotal = lastPeriodData.reduce(
      (sum, entry) => sum + entry.total,
      0
    );
    const previousPeriodTotal = previousPeriodData.reduce(
      (sum, entry) => sum + entry.total,
      0
    );

    if (previousPeriodTotal === 0) {
      return null;
    }
    return (
      ((lastPeriodTotal - previousPeriodTotal) / previousPeriodTotal) * 100
    );
  }
}

function formatLabel(key, timeRange) {
  if (timeRange === "d") return format(new Date(key), "MMM d");
  if (timeRange === "w") {
    const [yearStr, weekStr] = key.split("-W");
    const year = parseInt(yearStr, 10);
    const week = parseInt(weekStr, 10);
    const weekStart = startOfWeek(
      setISOWeek(setISOWeekYear(new Date(), year), week),
      { weekStartsOn: 1 }
    );
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    return `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d")}`;
  }
  if (timeRange === "m") return format(new Date(key + "-01"), "MMM yyyy");
  return key;
}

function formatKey(date, timeRange) {
  if (timeRange === "d") {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (timeRange === "w") {
    const year = getISOWeekYear(date);
    const week = getISOWeek(date);
    return `${year}-W${String(week).padStart(2, "0")}`;
  }
  if (timeRange === "m")
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
      2,
      "0"
    )}`;
  return date.toISOString().split("T")[0];
}

function getFullTimeRange(timeRange, now) {
  if (timeRange === "lastMonth") {
    const prevMonthDate = subMonths(now, 2);
    const start = startOfMonth(prevMonthDate);
    const end = endOfMonth(subMonths(now, 1));
    return { start, end };
  } else if (timeRange.endsWith("d")) {
    const days = parseInt(timeRange.replace("d", ""));
    const start = subDays(now, days * 2 - 1);
    const end = endOfDay(now);
    return { start, end };
  } else if (timeRange.endsWith("w")) {
    const weeks = parseInt(timeRange.replace("w", ""));
    const start = startOfWeek(subWeeks(now, weeks * 2 - 1), {
      weekStartsOn: 1,
    });
    const end = endOfWeek(now, { weekStartsOn: 1 });
    return { start, end };
  } else if (timeRange.endsWith("m")) {
    const months = parseInt(timeRange.replace("m", ""));
    const start = startOfMonth(subMonths(now, months * 2 - 1));
    const end = endOfMonth(now);
    return { start, end };
  }
  const start = subDays(now, 14);
  const end = endOfDay(now);
  return { start, end };
}

export async function GET(request) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["owner", "manager"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const timeRange = searchParams.get("timeRange") || "7d";
  const now = new Date();

  const { start, end } = getFullTimeRange(timeRange, now);

  try {
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: "completed",
        createdAt: { gte: start, lte: end },
      },
      select: { createdAt: true, type: true, total: true },
      orderBy: { createdAt: "asc" },
    });

    const timeZone = "Africa/Addis_Ababa";

    let currentPeriodStart, currentPeriodEnd;
    if (timeRange === "lastMonth") {
      currentPeriodStart = startOfMonth(subMonths(now, 1));
      currentPeriodEnd = endOfMonth(subMonths(now, 1));
    } else if (timeRange.endsWith("d")) {
      const days = parseInt(timeRange.replace("d", ""));
      currentPeriodStart = subDays(now, days - 1);
      currentPeriodEnd = endOfDay(now);
    } else {
      currentPeriodStart = subDays(now, 7);
      currentPeriodEnd = now;
    }

    const currentPeriodOrders = orders.filter((o) =>
      isWithinInterval(new Date(o.createdAt), {
        start: currentPeriodStart,
        end: currentPeriodEnd,
      })
    );

    const hourCounts = {};
    currentPeriodOrders.forEach((o) => {
      const localDate = toZonedTime(new Date(o.createdAt), timeZone);
      const hour = localDate.getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    const peakHour = Object.entries(hourCounts).reduce(
      (max, [hour, count]) =>
        count > max.count ? { hour: Number(hour), count } : max,
      { hour: -1, count: 0 }
    );

    let peakOrderingHour = "N/A";
    if (peakHour.hour !== -1) {
      const startHour = peakHour.hour % 12 || 12;
      const endHour = (peakHour.hour + 1) % 12 || 12;
      const startMeridiem = peakHour.hour < 12 ? "AM" : "PM";
      const endMeridiem =
        peakHour.hour + 1 >= 12 && peakHour.hour + 1 < 24 ? "PM" : "AM";
      peakOrderingHour = `${startHour}${startMeridiem} - ${endHour}${endMeridiem}`;
    }

    const groupBy = timeRange.endsWith("d")
      ? "d"
      : timeRange.endsWith("w")
      ? "w"
      : "m";
    const revenueByKey = {};
    for (const order of orders) {
      const key = formatKey(new Date(order.createdAt), groupBy);
      if (!revenueByKey[key]) {
        revenueByKey[key] = { dineIn: 0, delivery: 0, total: 0 };
      }
      const total = Number(order.total) || 0;
      revenueByKey[key].dineIn += order.type === "dine_in" ? total : 0;
      revenueByKey[key].delivery += order.type === "delivery" ? total : 0;
      revenueByKey[key].total += total;
    }

    const fullResult = [];
    let cursor = start;
    const loopEnd = endOfDay(end);
    while (cursor <= loopEnd) {
      const key = formatKey(cursor, groupBy);
      const data = revenueByKey[key] || { dineIn: 0, delivery: 0, total: 0 };
      fullResult.push({
        date: key,
        dineIn: data.dineIn,
        delivery: data.delivery,
        total: data.total,
        label: formatLabel(key, groupBy),
      });

      if (groupBy === "d") {
        cursor = addDays(cursor, 1);
      } else if (groupBy === "w") {
        cursor = addWeeks(cursor, 1);
      } else if (groupBy === "m") {
        cursor = addMonths(cursor, 1);
      } else {
        break;
      }
    }

    const periodLength = timeRange.endsWith("d")
      ? parseInt(timeRange.replace("d", ""))
      : timeRange.endsWith("w")
      ? parseInt(timeRange.replace("w", ""))
      : timeRange.endsWith("m")
      ? parseInt(timeRange.replace("m", ""))
      : 7;

    const chartData = fullResult.slice(-periodLength);
    const totalRevenue = chartData.reduce((sum, entry) => sum + entry.total, 0);

    const growthData = fullResult.slice(-periodLength * 2);
    const growth = calculateGrowth(growthData, timeRange);

    return NextResponse.json({
      data: chartData,
      growth,
      totalRevenue,
      peakOrderingHour,
    });
  } catch (error) {
    console.error("API Error: Failed to fetch analytics data", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}