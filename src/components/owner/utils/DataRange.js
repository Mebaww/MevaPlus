import { subDays, startOfMonth, endOfMonth, parseISO, startOfDay, endOfDay, subMonths } from "date-fns";

export function getDatesFromTimeRange(timeRange) {
  const now = new Date();
  let start, end;

    if (timeRange === "lastMonth") {
      const lastMonthDate = subMonths(now, 1);
      start = startOfMonth(lastMonthDate);
      end = endOfMonth(lastMonthDate);
    } else if (timeRange.endsWith("d")) {
      const days = parseInt(timeRange.replace("d", ""), 10);
      start = startOfDay(subDays(now, days - 1));
      end = endOfDay(now);
    } else if (timeRange.endsWith("w")) {
      const weeks = parseInt(timeRange.replace("w", ""), 10);
      start = startOfWeek(subWeeks(now, weeks - 1), { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
    } else if (timeRange.endsWith("m")) {
      const months = parseInt(timeRange.replace("m", ""), 10);
      start = startOfMonth(subMonths(now, months - 1));
      end = endOfMonth(now);
    } else {
      // Default to '30d' if the range is invalid
      start = startOfDay(subDays(now, 29));
      end = endOfDay(now);
    }

  return { start, end };
}