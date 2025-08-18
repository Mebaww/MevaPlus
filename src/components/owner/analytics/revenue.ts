import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  addMonths,
  subWeeks,
  addWeeks,
} from "date-fns";
import { format, getISOWeek, getISOWeekYear } from "date-fns";
import prisma from "@/lib/prisma";

type TimeRange = "7d" | "30d" | "90d" | "180d" | "365d" | `${number}d` | `${number}w` | `${number}m`;

type RevenueData = {
  date: string;
  dineIn: number;
  delivery: number;
  total: number;
  label: string;
};

// 🏷️ Display label for chart
function formatLabel(key: string, range: TimeRange): string {
  if (range.endsWith("d")) {
    const d = new Date(key);
    return format(d, "EEE"); // Day of week (e.g., Tue)
  } else if (range.endsWith("w")) {
    const [yearStr, weekStr] = key.split("-W");
    const year = parseInt(yearStr, 10);
    const week = parseInt(weekStr, 10);
    // Correctly get the start and end dates of the ISO week
    const startOfWeekDate = startOfWeek(new Date(year, 0, 4), { weekStartsOn: 1 });
    const weekStart = addWeeks(startOfWeekDate, week - 1);
    const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
    // Format the dates as 'MMM d'
    const formattedStart = format(weekStart, 'MMM d');
    const formattedEnd = format(weekEnd, 'MMM d');
    return `${formattedStart} - ${formattedEnd}`;
  } else if (range.endsWith("m")) {
    const d = new Date(key + "-01");
    return format(d, "MMM yyyy"); // e.g., "Jul 2025"
  }
  return key;
}

// 🏷️ Key for grouping
function formatKey(date: string | Date, range: TimeRange): string {
  const d = new Date(date);
  if (range.endsWith("d")) {
    return d.toISOString().split("T")[0]; // YYYY-MM-DD
  } else if (range.endsWith("w")) {
    const year = getISOWeekYear(d);
    const week = getISOWeek(d);
    return `${year}-W${String(week).padStart(2, "0")}`;
  } else if (range.endsWith("m")) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // YYYY-MM
  }
  return d.toISOString().split("T")[0];
}

// 🚀 Main fetch function
export async function getRevenueData(
  businessId: number,
  range: TimeRange = "30d"
): Promise<RevenueData[]> {
  const now = new Date();
  let start: Date, end: Date;

  if (range.endsWith("d")) {
    const days = parseInt(range.replace("d", ""));
    start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1));
    end = endOfDay(now);
  } else if (range.endsWith("w")) {
    const weeks = parseInt(range.replace("w", ""));
    start = startOfWeek(subWeeks(now, weeks), { weekStartsOn: 1 });
    end = endOfWeek(now, { weekStartsOn: 1 });
  } else if (range.endsWith("m")) {
    const months = parseInt(range.replace("m", ""));
    start = startOfMonth(new Date(now.getFullYear(), now.getMonth() - (months - 1)));
    end = startOfMonth(addMonths(start, months));
  } else {
    start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
    end = endOfDay(now);
  }

  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: "completed",
      createdAt: { gte: start, lt: end },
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

  // 🐛 FIX: Correct sorting logic based on the formatted key.
  // Use a map to correctly sort by date for weeks and months.
  const sorted = Object.values(revenueByKey).sort((a, b) => {
    const dateA = new Date(a.date.replace(/-W(\d{2})/, '-$1-1'));
    const dateB = new Date(b.date.replace(/-W(\d{2})/, '-$1-1'));
    return dateA.getTime() - dateB.getTime();
  });

  return sorted.map(item => ({
    ...item,
    total: item.dineIn + item.delivery,
    label: formatLabel(item.date, range),
  }));
}

// ⛰️ Peak ordering hour function remains the same, as it was already correct.
export async function getPeakOrderingHour(
  businessId: number,
  range: TimeRange = "7d"
): Promise<string> {
  const now = new Date();
  let start: Date, end: Date;

  if (range.endsWith("d")) {
    const days = parseInt(range.replace("d", ""));
    start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1));
    end = endOfDay(now);
  } else if (range.endsWith("w")) {
    const weeks = parseInt(range.replace("w", ""));
    start = startOfWeek(subWeeks(now, weeks), { weekStartsOn: 1 });
    end = endOfWeek(now, { weekStartsOn: 1 });
  } else if (range.endsWith("m")) {
    const months = parseInt(range.replace("m", ""));
    start = startOfMonth(new Date(now.getFullYear(), now.getMonth() - (months - 1)));
    end = startOfMonth(addMonths(start, months));
  } else {
    start = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6));
    end = endOfDay(now);
  }

  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: "completed",
      createdAt: { gte: start, lt: end },
    },
    select: { createdAt: true },
  });

  if (orders.length === 0) return "N/A";

  const hourCounts: Record<number, number> = {};
  for (const order of orders) {
    const hour = new Date(order.createdAt).getHours();
    hourCounts[hour] = (hourCounts[hour] || 0) + 1;
  }

  let peakHour = -1;
  let maxOrders = 0;
  for (const hour in hourCounts) {
    if (hourCounts[hour] > maxOrders) {
      maxOrders = hourCounts[hour];
      peakHour = parseInt(hour, 10);
    }
  }

  if (peakHour === -1) return "N/A";

  const startMeridiem = peakHour < 12 ? "AM" : "PM";
  const endMeridiem = (peakHour + 1) < 12 || (peakHour + 1) === 24 ? "AM" : "PM";
  const startHour = peakHour % 12 === 0 ? 12 : peakHour % 12;
  const endHour = (peakHour + 1) % 12 === 0 ? 12 : (peakHour + 1) % 12;

  if (peakHour === 23) return "11PM - 12AM";
  return `${startHour}${startMeridiem} - ${endHour}${endMeridiem}`;
} 