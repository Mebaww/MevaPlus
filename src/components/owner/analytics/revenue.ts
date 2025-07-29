import {
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfWeek,
  startOfWeek,
  addWeeks,
  subWeeks,
} from "date-fns";
import { format, getISOWeek, getISOWeekYear } from "date-fns";
import prisma from "@/lib/prisma";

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

// 🏷️ Label formatter for the chart
function formatLabel(dateKey: string, timeRange: string) {
  let d;

  if (timeRange === "30d" || timeRange === "90d") {
    d = parseISOWeekStringToDate(dateKey);
  } else {
    d = new Date(dateKey);
  }

  if (isNaN(d.getTime())) {
    console.error(`Invalid date object for key: ${dateKey}`);
    return "Invalid Date";
  }

  switch (timeRange) {
    case "7d":
      return format(d, "EEE");
    case "30d":
    case "90d":
      return `Week ${getISOWeek(d)}`;
    case "180d":
    case "365d":
      return format(d, "MMM");
    default:
      return dateKey;
  }
}

// 📅 Grouping key generator
function formatKey(date: string | Date, currentRange: string): string {
  const d = new Date(date);
  if (currentRange === "7d") {
    return d.toISOString().split("T")[0]; // YYYY-MM-DD
  }
  if (currentRange === "30d" || currentRange === "90d") {
    const year = getISOWeekYear(d);
    const week = getISOWeek(d);
    return `${year}-W${String(week).padStart(2, "0")}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // YYYY-MM
}

// 🚀 Main revenue fetcher
export async function getRevenueData(businessId: number, timeRange = "30d") {
  const now = new Date();
  let start: Date, end: Date;

  switch (timeRange) {
    case "7d":
      start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
      end = endOfDay(now);
      break;
    case "30d":
    case "90d":
      const weeksToGoBack = timeRange === "30d" ? 4 : 12;
      start = startOfWeek(subWeeks(now, weeksToGoBack), { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
      break;
    case "180d":
      start = startOfMonth(new Date(now.getFullYear(), now.getMonth() - 5, 1));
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
      createdAt: {
        gte: start,
        lte: end,
      },
    },
    select: {
      id: true,
      type: true,
      createdAt: true,
      total: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  const revenueByKey: Record<string, { date: string; dineIn: number; delivery: number }> = {};
  for (const order of orders) {
    const key = formatKey(order.createdAt, timeRange);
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

  const sortedData = Object.values(revenueByKey).sort((a, b) => {
    const dateA =
      timeRange === "30d" || timeRange === "90d"
        ? parseISOWeekStringToDate(a.date)
        : timeRange === "7d"
        ? new Date(a.date)
        : new Date(a.date + "-01");

    const dateB =
      timeRange === "30d" || timeRange === "90d"
        ? parseISOWeekStringToDate(b.date)
        : timeRange === "7d"
        ? new Date(b.date)
        : new Date(b.date + "-01");

    return dateA.getTime() - dateB.getTime();
  });

  return sortedData.map(item => ({
    ...item,
    total: item.dineIn + item.delivery,
    label: formatLabel(item.date, timeRange),
  }));
}
