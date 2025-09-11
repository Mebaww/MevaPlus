import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  addDays,
  addWeeks,
  addMonths,
  subMonths,
  subWeeks,
  setISOWeek,
  setISOWeekYear,
  format,
  getISOWeek,
  getISOWeekYear,
  subDays,
} from "date-fns";
import prisma from "@/lib/prisma";

type TimeRange =
  | "7d"
  | "30d"
  | "90d"
  | "180d"
  | "365d"
  | "lastMonth"
  | `${number}d`
  | `${number}w`
  | `${number}m`;

type RevenueData = {
  date: string;
  dineIn: number;
  delivery: number;
  total: number;
  label: string;
};

// Display label for chart
function formatLabel(key: string, range: "d" | "w" | "m"): string {
  if (range === "d") return format(new Date(key), "MMM d");
  if (range === "w") {
    const [yearStr, weekStr] = key.split("-W");
    const year = parseInt(yearStr, 10);
    const week = parseInt(weekStr, 10);
    const weekStart = startOfWeek(setISOWeek(setISOWeekYear(new Date(), year), week), { weekStartsOn: 1 });
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    return `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d")}`;
  }
  if (range === "m") return format(new Date(key + "-01"), "MMM yyyy");
  return key;
}

//  Key for grouping
function formatKey(date: Date, range: "d" | "w" | "m"): string {
  if (range === "d") {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (range === "w") {
    const year = getISOWeekYear(date);
    const week = getISOWeek(date);
    return `${year}-W${String(week).padStart(2, "0")}`;
  }
  if (range === "m") return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  return date.toISOString().split("T")[0];
}
export async function getRevenueData(
  restaurantId: number,
  range: TimeRange = "30d"
): Promise<RevenueData[]> {
  const now = new Date();
  let start: Date, end: Date;

  if (range === "lastMonth") {
    const lastMonthDate = subMonths(now, 1);
    start = startOfMonth(lastMonthDate);
    end = endOfMonth(lastMonthDate);
  } else if (range.endsWith("d")) {
    const days = parseInt(range.replace("d", ""));
    start = startOfDay(subDays(now, days - 1));
    end = endOfDay(now);
  } else if (range.endsWith("w")) {
    const weeks = parseInt(range.replace("w", ""));
    start = startOfWeek(subWeeks(now, weeks - 1), { weekStartsOn: 1 });
    end = endOfWeek(now, { weekStartsOn: 1 });
  } else if (range.endsWith("m")) {
    const months = parseInt(range.replace("m", ""));
    start = startOfMonth(subMonths(now, months - 1));
    end = endOfMonth(now);
  } else {
    start = startOfDay(subDays(now, 29));
    end = endOfDay(now);
  }

  const orders = await prisma.order.findMany({
    where: {
      restaurantId,
      status: "completed",
      createdAt: { gte: start, lte: end },
    },
    select: { createdAt: true, type: true, total: true },
    orderBy: { createdAt: "asc" },
  });

  const revenueByKey: Record<string, { dineIn: number; delivery: number }> = {};

  const groupBy: "d" | "w" | "m" =
    range.endsWith("w") ? "w" : range.endsWith("m") && range !== "lastMonth" ? "m" : "d";

  for (const order of orders) {
    const key = formatKey(new Date(order.createdAt), groupBy);
    if (!revenueByKey[key]) revenueByKey[key] = { dineIn: 0, delivery: 0 };
    const total = Number(order.total) || 0;
    if (order.type === "dine_in") revenueByKey[key].dineIn += total;
    else if (order.type === "delivery") revenueByKey[key].delivery += total;
  }

  const result: RevenueData[] = [];
  if (!start) return [];

  let cursor = start;
  // EndOfDay to ensure the loop includes the final day completely
  const loopEnd = endOfDay(end); 
  while (cursor <= loopEnd) {
    const key = formatKey(cursor, groupBy);
    const data = revenueByKey[key] || { dineIn: 0, delivery: 0 };
    
    result.push({
      date: key,
      dineIn: data.dineIn,
      delivery: data.delivery,
      total: data.dineIn + data.delivery,
      label: formatLabel(key, groupBy),
    });

    if (groupBy === "d") cursor = addDays(cursor, 1);
    else if (groupBy === "w") cursor = addWeeks(cursor, 1);
    else if (groupBy === "m") cursor = addMonths(cursor, 1);
    else break;
  }

  return result;
}
export async function getPeakOrderingHour(restaurantId: number, range: TimeRange = "7d"): Promise<string> {
  const now = new Date();
  let start: Date, end: Date;
  if (range === "lastMonth") {
    const lastMonthDate = subMonths(now, 1);
    start = startOfMonth(lastMonthDate);
    end = endOfMonth(lastMonthDate);
  } else if (range.endsWith("d")) {
    const days = parseInt(range.replace("d", ""));
    start = startOfDay(subDays(now, days - 1));
    end = endOfDay(now);
  } else if (range.endsWith("w")) {
    const weeks = parseInt(range.replace("w", ""));
    start = startOfWeek(subWeeks(now, weeks - 1), { weekStartsOn: 1 });
    end = endOfWeek(now, { weekStartsOn: 1 });
  } else if (range.endsWith("m")) {
    const months = parseInt(range.replace("m", ""));
    start = startOfMonth(subMonths(now, months - 1));
    end = endOfMonth(now);
  } else {
    start = startOfDay(subDays(now, 6));
    end = endOfDay(now);
  }
  const orders = await prisma.order.findMany({
    where: {
      restaurantId,
      status: "completed",
      createdAt: { gte: start, lte: end },
    },
    select: { createdAt: true },
  });

  if (!orders.length) return "N/A";

  const hourCounts: Record<number, number> = {};
  orders.forEach(o => {
    const hour = new Date(o.createdAt).getHours();
    hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  });

  const peakHour = Object.entries(hourCounts).reduce(
    (max, [hour, count]) => (count > max.count ? { hour: Number(hour), count } : max),
    { hour: -1, count: 0 }
  );

  if (peakHour.hour === -1) return "N/A";

  const startHour = peakHour.hour % 12 || 12;
  const endHour = (peakHour.hour + 1) % 12 || 12;
  const startMeridiem = peakHour.hour < 12 ? "AM" : "PM";
  const endMeridiem = (peakHour.hour + 1) % 12 || (peakHour.hour + 1) === 24 ? "AM" : "PM";

  return `${startHour}${startMeridiem} - ${endHour}${endMeridiem}`;
}