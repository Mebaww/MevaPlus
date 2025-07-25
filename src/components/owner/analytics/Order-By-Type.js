import { startOfMonth, endOfMonth, differenceInCalendarWeeks, startOfWeek } from "date-fns";
import prisma from "@/lib/prisma";

export async function getOrderTypeAnalytics(businessId) {
  const now = new Date();
  const start = startOfMonth(now);
  const end = endOfMonth(now);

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

  const dataByWeek = {};

  for (const item of grouped) {
    const order = orders.find((o) => o.id === item.orderId);
    if (!order) continue;

    // Get the Monday of the order date week
    const weekStart = startOfWeek(order.createdAt, { weekStartsOn: 1 });

    // Calculate week number relative to the first week of the month
    const weekNumber = differenceInCalendarWeeks(weekStart, start, { weekStartsOn: 1 }) + 1;

    const weekLabel = `Week ${weekNumber}`;

    if (!dataByWeek[weekLabel]) {
      dataByWeek[weekLabel] = {
        week: weekLabel,
        dine_In: 0,
        Delivery: 0,
      };
    }

    if (order.type === "dine_in") {
      dataByWeek[weekLabel].dine_In += item._sum.quantity || 0;
    } else if (order.type === "delivery") {
      dataByWeek[weekLabel].Delivery += item._sum.quantity || 0;
    }
  }

  // Sort by week number ascending (Week 1, Week 2,...)
  return Object.values(dataByWeek).sort((a, b) => {
    const aNum = parseInt(a.week.replace("Week ", ""));
    const bNum = parseInt(b.week.replace("Week ", ""));
    return aNum - bNum;
  });
}
