import { 
  startOfDay, 
  endOfDay, 
  subDays, 
  format, 
  addDays, 
  startOfMonth, 
  endOfMonth 
} from "date-fns";
import prisma from "@/lib/prisma";

export async function getOrderTypeAnalytics(businessId, timeRange = "30d") {
  const now = new Date();

  let start: Date, end: Date = endOfDay(now);

  if (timeRange === "lastMonth") {
    const lastMonthDate = subDays(startOfMonth(now), 1); // go to last month
    start = startOfMonth(lastMonthDate);
    end = endOfMonth(lastMonthDate);
  } else if (timeRange === "7d") start = startOfDay(subDays(now, 6));
  else if (timeRange === "30d") start = startOfDay(subDays(now, 29));
  else if (timeRange === "90d") start = startOfDay(subDays(now, 89));
  else if (timeRange === "180d") start = startOfDay(subDays(now, 179));
  else if (timeRange === "1y") start = startOfDay(subDays(now, 364));
  else start = startOfDay(subDays(now, 29));

  // Fetch grouped order items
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
    _sum: { quantity: true },
  });

  const orderIds = grouped.map((g) => g.orderId);
  const orders = await prisma.order.findMany({
    where: { id: { in: orderIds } },
    select: { id: true, type: true, createdAt: true },
  });

  // Map daily totals
  const dataByKey: Record<string, { key: string; period: string; dine_In: number; Delivery: number }> = {};
  for (const item of grouped) {
    const order = orders.find((o) => o.id === item.orderId);
    if (!order) continue;

    const key = format(order.createdAt, "yyyy-MM-dd");
    if (!dataByKey[key]) dataByKey[key] = { key, period: key, dine_In: 0, Delivery: 0 };

    if (order.type === "dine_in") dataByKey[key].dine_In += item._sum.quantity || 0;
    else if (order.type === "delivery") dataByKey[key].Delivery += item._sum.quantity || 0;
  }

  // Fill missing dates
  const allDates: string[] = [];
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    allDates.push(format(d, "yyyy-MM-dd"));
  }

  const dailyData = allDates.map((key) => {
    const data = dataByKey[key];
    return {
      key,
      period: format(new Date(key), "MMM d"),
      dine_In: data?.dine_In || 0,
      Delivery: data?.Delivery || 0,
    };
  });

  // Weekly grouping for lastMonth or 30d
  if (timeRange === "30d" || timeRange === "lastMonth") {
    const weeklyData = [];
    let chunkStartIndex = 0;
    let weekTotal = { dine_In: 0, Delivery: 0 };

    for (let i = 0; i < dailyData.length; i++) {
      weekTotal.dine_In += dailyData[i].dine_In;
      weekTotal.Delivery += dailyData[i].Delivery;
      const isWeekEnd = (i + 1) % 7 === 0 || i === dailyData.length - 1;

      if (isWeekEnd) {
        const startDate = new Date(dailyData[chunkStartIndex].key);
        const endDate = new Date(dailyData[i].key);
        const sameMonth = startDate.getMonth() === endDate.getMonth();
        const label = sameMonth
          ? `${format(startDate, "MMM d")}-${format(endDate, "d")}`
          : `${format(startDate, "MMM d")} - ${format(endDate, "MMM d")}`;

        weeklyData.push({
          period: label,
          dine_In: weekTotal.dine_In,
          Delivery: weekTotal.Delivery,
        });

        chunkStartIndex = i + 1;
        weekTotal = { dine_In: 0, Delivery: 0 };
      }
    }

    return weeklyData;
  }

  // Monthly grouping for 90d+
  const monthlyMap: Record<string, { period: string; dine_In: number; Delivery: number }> = {};
  dailyData.forEach((d) => {
    const date = new Date(d.key);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    if (!monthlyMap[monthKey])
      monthlyMap[monthKey] = { period: date.toLocaleString("default", { month: "short" }), dine_In: 0, Delivery: 0 };
    monthlyMap[monthKey].dine_In += d.dine_In;
    monthlyMap[monthKey].Delivery += d.Delivery;
  });

  return Object.values(monthlyMap).sort((a, b) => new Date(a.period).getTime() - new Date(b.period).getTime());
}
