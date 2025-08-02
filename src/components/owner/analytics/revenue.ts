import {
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  startOfYear,
  startOfWeek,
  endOfWeek,
  addWeeks,
  subWeeks,
} from "date-fns";
import { format, getISOWeek, getISOWeekYear } from "date-fns";
import prisma from "@/lib/prisma";

type TimeRange = "7d" | "30d" | "90d" | "180d" | "365d";

type RevenueData = {
  date: string;
  dineIn: number;
  delivery: number;
  total: number;
  label: string;
};

// 🧠 Converts 'YYYY-W##' to the Monday of that ISO week
function parseISOWeekStringToDate(isoWeekString: string): Date {
  const [yearStr, weekStr] = isoWeekString.split("-W");
  const year = parseInt(yearStr, 10);
  const weekNumber = parseInt(weekStr, 10);

  if (isNaN(year) || isNaN(weekNumber)) {
    console.error("Invalid ISO week string:", isoWeekString);
    return new Date("Invalid Date");
  }

  let date = new Date(year, 0, 4); // ISO week 1 always contains Jan 4
  date = startOfWeek(date, { weekStartsOn: 1 });
  return addWeeks(date, weekNumber - 1);
}

// 📅 Key for grouping based on range
function formatKey(date: string | Date, range: TimeRange): string {
  const d = new Date(date);

  switch (range) {
    case "7d":
      return d.toISOString().split("T")[0]; // YYYY-MM-DD
    case "30d":
    case "90d":
      const year = getISOWeekYear(d);
      const week = getISOWeek(d);
      return `${year}-W${String(week).padStart(2, "0")}`;
    case "180d":
    case "365d":
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    default:
      return d.toISOString().split("T")[0];
  }
}

// 🏷️ Display label for chart
function formatLabel(key: string, range: TimeRange): string {
  let d: Date;

  if (range === "30d" || range === "90d") {
    d = parseISOWeekStringToDate(key);
  } else {
    d = new Date(range === "180d" || range === "365d" ? key + "-01" : key);
  }

  if (isNaN(d.getTime())) {
    return "Invalid Date";
  }

  switch (range) {
    case "7d":
      return format(d, "EEE");
    case "30d":
    case "90d":
      return `Week ${getISOWeek(d)}`;
    case "180d":
    case "365d":
      return format(d, "MMM");
    default:
      return key;
  }
}

// 🚀 Main fetch function
export async function getRevenueData(
  businessId: number,
  range: TimeRange = "30d"
): Promise<RevenueData[]> {
  const now = new Date();
  let start: Date, end: Date;

  switch (range) {
    case "7d":
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
      end = endOfDay(now);
      break;
    case "30d":
    case "90d":
      const weeksBack = range === "30d" ? 4 : 12;
      start = startOfWeek(subWeeks(now, weeksBack), { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
      break;
    case "180d":
      start = startOfMonth(new Date(now.getFullYear(), now.getMonth() - 5));
      end = endOfDay(now);
      break;
    case "365d":
      start = startOfYear(new Date(now.getFullYear() - 1, 0, 1));
      end = endOfDay(now);
      break;
    default:
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
      end = endOfDay(now);
  }

  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: "completed",
      createdAt: { gte: start, lte: end },
    },
    select: {
      id: true,
      type: true,
      createdAt: true,
      total: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const revenueByKey: Record<string, { date: string; dineIn: number; delivery: number }> = {};

  for (const order of orders) {
    const key = formatKey(order.createdAt, range);
    if (!revenueByKey[key]) {
      revenueByKey[key] = { date: key, dineIn: 0, delivery: 0 };
    }

    const total = parseFloat(order.total as unknown as string) || 0;
    if (order.type === "dine_in") {
      revenueByKey[key].dineIn += total;
    } else if (order.type === "delivery") {
      revenueByKey[key].delivery += total;
    }
  }

  const sorted = Object.values(revenueByKey).sort((a, b) => {
    const getDate = (entry: typeof a) => {
      if (range === "30d" || range === "90d") {
        return parseISOWeekStringToDate(entry.date);
      } else if (range === "7d") {
        return new Date(entry.date);
      } else {
        return new Date(entry.date + "-01");
      }
    };
    return getDate(a).getTime() - getDate(b).getTime();
  });

  return sorted.map(item => ({
    ...item,
    total: item.dineIn + item.delivery,
    label: formatLabel(item.date, range),
  }));
}
