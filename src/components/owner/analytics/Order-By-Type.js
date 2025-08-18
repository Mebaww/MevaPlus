import {
  startOfWeek,
  endOfWeek,
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  format,
  differenceInCalendarWeeks,
  differenceInCalendarMonths,
  addDays,
  subDays,
  subMonths,
  subYears,
} from "date-fns";
import prisma from "@/lib/prisma";

export async function getOrderTypeAnalytics(businessId, timeRange = "30d") {
  const now = new Date();

  // Dynamically compute start and end based on timeRange
  let start, end;
  switch (timeRange) {
    case "7d":
      start = startOfDay(subDays(now, 6));
      end = endOfDay(now);
      break;
    case "30d":
      start = startOfDay(subDays(now, 29));
      end = endOfDay(now);
      break;
    case "90d":
      start = startOfDay(subDays(now, 89));
      end = endOfDay(now);
      break;
    case "180d":
      start = startOfDay(subDays(now, 179));
      end = endOfDay(now);
      break;
    case "1y":
      start = startOfDay(subYears(now, 1));
      end = endOfDay(now);
      break;
    default:
      start = startOfDay(subDays(now, 29));
      end = endOfDay(now);
  }

  // Fetch order items and group by orderId
  const grouped = await prisma.orderItem.groupBy({
    by: ["orderId"],
    where: {
      createdAt: { gte: start, lte: end },
      order: {
        businessId,
        status: "completed",
        createdAt: { gte: start, lte: end },
      },
    },
    _sum: {
      quantity: true,
    },
  });

  const orderIds = grouped.map((g) => g.orderId);

  const orders = await prisma.order.findMany({
    where: {
      id: { in: orderIds },
    },
    select: {
      id: true,
      type: true,
      createdAt: true,
    },
  });

  const dataByPeriod = {};

  for (const item of grouped) {
    const order = orders.find((o) => o.id === item.orderId);
    if (!order) continue;

    let label = "";

    if (timeRange === "7d") {
      // Group by weekday name (Mon, Tue)
      label = format(order.createdAt, "EEE");
    } else if (["30d", "90d"].includes(timeRange)) {
      // Group by week range label (e.g., Aug 1-7 or Aug 28 - Sep 3)
      const weekStart = startOfWeek(order.createdAt, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(order.createdAt, { weekStartsOn: 1 });
      const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
      label = sameMonth
        ? `${format(weekStart, "MMM d")}-${format(weekEnd, "d")}`
        : `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d")}`;
    } else if (["180d", "1y"].includes(timeRange)) {
      // Group by month (e.g., Jun, Jul)
      label = format(order.createdAt, "MMM");
    }

    if (!dataByPeriod[label]) {
      dataByPeriod[label] = {
        period: label,
        dine_In: 0,
        Delivery: 0,
      };
    }
    if (order.type === "dine_in") {
      dataByPeriod[label].dine_In += item._sum.quantity || 0;
    } else if (order.type === "delivery") {
      dataByPeriod[label].Delivery += item._sum.quantity || 0;
    }
  }

  // Sort result
  const sorted = Object.values(dataByPeriod).sort((a, b) => {
    // Sort by weekday order for 7d
    if (timeRange === "7d") {
      const dayOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      return dayOrder.indexOf(a.period) - dayOrder.indexOf(b.period);
    }

    // Sort by week range start date
    if (["30d", "90d"].includes(timeRange)) {
      const parseStart = (label) => {
        const normalized = label.includes(" - ") ? label.split(" - ")[0] : label.split("-")[0];
        return new Date(normalized + ", " + new Date().getFullYear());
      };
      return parseStart(a.period) - parseStart(b.period);
    }

    // Sort by month index
    if (["180d", "1y"].includes(timeRange)) {
      const monthOrder = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return monthOrder.indexOf(a.period) - monthOrder.indexOf(b.period);
    }

    return 0;
  });

  return sorted;
}
