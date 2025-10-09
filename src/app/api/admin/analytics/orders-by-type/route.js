import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getDatesFromTimeRange } from "@/components/owner/utils/DataRange";
import { addDays, format } from "date-fns";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function GET(request) {


  const session = await getServerSession(authOptions)
  const restaurantId = session?.user?.restaurantId;
  const { searchParams } = new URL(request.url);
  const timeRange = searchParams.get("timeRange") || "7d";
  const allowedRoles = ["owner", "manager"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  
  try {
    const { start, end } = getDatesFromTimeRange(timeRange);

    const grouped = await prisma.orderItem.groupBy({
      by: ["orderId"],
      where: {
        createdAt: { gte: start, lte: end },
        order: {
          restaurantId,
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
      return NextResponse.json(dailyData);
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

      return NextResponse.json(weeklyData);
    }

    const monthlyMap = {};
    dailyData.forEach((d) => {
      const date = new Date(d.key);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = {
          period: format(date, "MMM"),
          dineIn: 0,
          delivery: 0,
        };
      }
      monthlyMap[monthKey].dineIn += d.dineIn;
      monthlyMap[monthKey].delivery += d.delivery;
    });

    const sortedMonthlyData = Object.keys(monthlyMap)
      .sort()
      .map((key) => monthlyMap[key]);

    return NextResponse.json(sortedMonthlyData);
  } catch (error) {
    console.error("API Error: Failed to fetch order type analytics", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
