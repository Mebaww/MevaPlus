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

  let start, end = endOfDay(now);

  if (timeRange === "lastMonth") {
    const lastMonthDate = subDays(startOfMonth(now), 1);
    start = startOfMonth(lastMonthDate);
    end = endOfMonth(lastMonthDate);
  } else if (timeRange === "7d" || timeRange === "weekly") {
    start = startOfDay(subDays(now, 6)); 
  } else if (timeRange === "30d") {
    start = startOfDay(subDays(now, 29));
  } else if (timeRange === "90d") {
    start = startOfDay(subDays(now, 89));
  } else if (timeRange === "180d") {
    start = startOfDay(subDays(now, 179));
  } else if (timeRange === "1y") {
    start = startOfDay(subDays(now, 364));
  } else {
    start = startOfDay(subDays(now, 29));
  }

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

  const dataByKey = {};
  for (const item of grouped) {
    const order = orders.find((o) => o.id === item.orderId);
    if (!order) continue;

    const key = format(order.createdAt, "yyyy-MM-dd");
    if (!dataByKey[key]) {
      dataByKey[key] = { key, period: key, dineIn: 0, delivery: 0 };
    }

    if (order.type === "dine_in") {
      dataByKey[key].dineIn += item._sum.quantity || 0;
    } else if (order.type === "delivery") {
      dataByKey[key].delivery += item._sum.quantity || 0;
    }
  }

  const allDates = [];
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    allDates.push(format(d, "yyyy-MM-dd"));
  }

  const dailyData = allDates.map((key) => {
    const data = dataByKey[key];
    return {
      key,
      period: format(new Date(key), "MMM d"),
      dineIn: data?.dineIn || 0,
      delivery: data?.delivery || 0,
    };
  });

  if (timeRange === "7d" || timeRange === "weekly") {
    return dailyData;
  }

  if (timeRange === "30d" || timeRange === "lastMonth") {
    const weeklyData = [];
    let chunkStartIndex = 0;

    for (let i = 0; i < dailyData.length; i++) {
      const isWeekEnd = (i + 1) % 7 === 0 || i === dailyData.length - 1;
      if (isWeekEnd) {
        const weekChunk = dailyData.slice(chunkStartIndex, i + 1);
        const weekTotal = weekChunk.reduce(
          (sum, day) => {
            sum.dineIn += day.dineIn;
            sum.delivery += day.delivery;
            return sum;
          },
          { dineIn: 0, delivery: 0 }
        );
        const startDate = new Date(weekChunk[0].key);
        const endDate = new Date(weekChunk[weekChunk.length - 1].key);
        const label = `${format(startDate, "MMM d")}-${format(endDate, "MMM d")}`;
        weeklyData.push({ period: label, ...weekTotal });
        chunkStartIndex = i + 1;
      }
    }
    return weeklyData;
  }

  const monthlyMap = {};
  dailyData.forEach((d) => {
    const date = new Date(d.key);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    if (!monthlyMap[monthKey]) {
      monthlyMap[monthKey] = { period: format(date, "MMM"), dineIn: 0, delivery: 0 };
    }
    monthlyMap[monthKey].dineIn += d.dineIn;
    monthlyMap[monthKey].delivery += d.delivery;
  });

  const sortedMonthlyData = Object.keys(monthlyMap)
    .sort() 
    .map((key) => monthlyMap[key]);

  return sortedMonthlyData;
}