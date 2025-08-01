import { subDays, startOfMonth, endOfMonth, parseISO, startOfDay, endOfDay } from "date-fns";

export function getDatesFromTimeRange(timeRange) {
  const now = new Date();
  let start, end;

  switch (timeRange) {
    case "7d":
      start = startOfDay(subDays(now, 7));
      end = endOfDay(now);
      break;
    case "30d":
      start = startOfDay(subDays(now, 30));
      end = endOfDay(now);
      break;
    case "90d":
      start = startOfDay(subDays(now, 90));
      end = endOfDay(now);
      break;
    case "month":
      start = startOfMonth(now);
      end = endOfMonth(now);
      break;
    case "all":
      start = new Date(0); // Epoch time
      end = now;
      break;
    default:
      // Default to last 30 days if no timeRange is provided
      start = startOfDay(subDays(now, 30));
      end = endOfDay(now);
  }

  return { start, end };
}