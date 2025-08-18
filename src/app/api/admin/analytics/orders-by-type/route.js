import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, format } from "date-fns";
import prisma from "@/lib/prisma";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const businessIdParam = searchParams.get("businessId");
    if (!businessIdParam) {
      return new Response(
        JSON.stringify({ error: "Missing businessId" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    const businessId = parseInt(businessIdParam);

    const now = new Date();
    const start = startOfMonth(now);
    const end = endOfMonth(now);

    // Group orderItems by orderId with sums within month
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

    // Get orders info for type and createdAt
    const orders = await prisma.order.findMany({
      where: { id: { in: orderIds } },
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

      // Monday as start of week, compute explicit range label
      const weekStart = startOfWeek(order.createdAt, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(order.createdAt, { weekStartsOn: 1 });
      const sameMonth = weekStart.getMonth() === weekEnd.getMonth();
      const weekLabel = sameMonth
        ? `${format(weekStart, "MMM d")}-${format(weekEnd, "d")}`
        : `${format(weekStart, "MMM d")} - ${format(weekEnd, "MMM d")}`;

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

    // Sort by week range start date ascending
    const result = Object.values(dataByWeek).sort((a, b) => {
      const parseStart = (label) => {
        const normalized = label.includes(" - ") ? label.split(" - ")[0] : label.split("-")[0];
        return new Date(normalized + ", " + new Date().getFullYear());
      };
      return parseStart(a.week) - parseStart(b.week);
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("API error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
