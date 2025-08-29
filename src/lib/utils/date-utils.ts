import {
  startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  subDays, subWeeks, subMonths, setISOWeek, setISOWeekYear,
} from "date-fns";

export type TimeRange =
  | "7d"
  | "30d"
  | "90d"
  | "180d"
  | "365d"
  | "lastMonth"
  | `${number}d`
  | `${number}w`
  | `${number}m`;

export function parseTimeRange(range: TimeRange, now: Date): { start: Date; end: Date } {
  let start: Date, end: Date;

  if (range === "lastMonth") {
    const lastMonthDate = subMonths(now, 1);
    start = startOfMonth(lastMonthDate);
    end = endOfMonth(lastMonthDate);
  } else if (range.endsWith("d")) {
    const days = parseInt(range.replace("d", ""), 10);
    start = startOfDay(subDays(now, days - 1));
    end = endOfDay(now);
  } else if (range.endsWith("w")) {
    const weeks = parseInt(range.replace("w", ""), 10);
    start = startOfWeek(subWeeks(now, weeks - 1), { weekStartsOn: 1 });
    end = endOfWeek(now, { weekStartsOn: 1 });
  } else if (range.endsWith("m")) {
    const months = parseInt(range.replace("m", ""), 10);
    start = startOfMonth(subMonths(now, months - 1));
    end = endOfMonth(now);
  } else {
    // Default to '30d' if the range is invalid
    start = startOfDay(subDays(now, 29));
    end = endOfDay(now);
  }

  return { start, end };
}
