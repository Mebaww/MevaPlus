import { 
  startOfDay, endOfDay, 
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfYear, endOfYear,
  differenceInCalendarWeeks,
  format
} from "date-fns";
import prisma from "@/lib/prisma";

function getDateRange(timeRange) {
  const now = new Date();
  switch (timeRange) {
    case "7d":
      return [startOfDay(new Date(now.setDate(now.getDate() - 6))), endOfDay(new Date())];
    case "30d":
      return [startOfDay(new Date(now.setDate(now.getDate() - 29))), endOfDay(new Date())];
    case "90d":
      return [startOfDay(new Date(now.setDate(now.getDate() - 89))), endOfDay(new Date())];
    case "180d":
      return [startOfMonth(new Date(now.getFullYear(), now.getMonth() - 5, 1)), endOfDay(new Date())];
    case "365d":
      return [startOfYear(new Date(now.getFullYear() - 1, 0, 1)), endOfDay(new Date())];
    default:
      return [startOfMonth(new Date()), endOfDay(new Date())];
  }
}

// Helper to format date keys for grouping depending on range
function formatKey(date, range) {
  const d = new Date(date);
  switch (range) {
    case "7d":
      return d.toISOString().split("T")[0]; // daily YYYY-MM-DD
    case "30d":
    case "90d": {
      // Weekly key YYYY-W## 
      const startWeek = startOfWeek(d, { weekStartsOn: 1 });
      const weekNumber = differenceInCalendarWeeks(startWeek, startOfWeek(new Date(), { weekStartsOn: 1 })) + 1;
      return `${d.getFullYear()}-W${weekNumber}`;
    }
    case "180d":
    case "365d":
    default:
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // Monthly YYYY-MM
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const businessIdParam = searchParams.get("businessId");
    const timeRange = searchParams.get("timeRange") || "30d";

    if (!businessIdParam) {
      return new Response(
        JSON.stringify({ error: "Missing businessId" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    const businessId = parseInt(businessIdParam);

    const [start, end] = getDateRange(timeRange);

    // Get all completed orders within the date range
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
    });

    // Aggregate revenue by date key and order type
    const revenueByKey = {};

    for (const order of orders) {
      const key = formatKey(order.createdAt, timeRange);

      if (!revenueByKey[key]) {
        revenueByKey[key] = {
          date: key,
          dineIn: 0,
          delivery: 0,
        };
      }

      if (order.type === "dine_in") {
        revenueByKey[key].dineIn += order.total || 0;
      } else if (order.type === "delivery") {
        revenueByKey[key].delivery += order.total || 0;
      }
    }

    // Sort keys properly by date ascending
    const sortedResult = Object.values(revenueByKey).sort((a, b) => {
      // For weekly keys, parse week number
      if (timeRange === "30d" || timeRange === "90d") {
        const [aYear, aWeek] = a.date.split("-W");
        const [bYear, bWeek] = b.date.split("-W");
        if (aYear === bYear) return parseInt(aWeek) - parseInt(bWeek);
        return parseInt(aYear) - parseInt(bYear);
      }
      // For daily or monthly keys, simple date comparison works
      return new Date(a.date) - new Date(b.date);
    });

    return new Response(JSON.stringify(sortedResult), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Revenue API error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
