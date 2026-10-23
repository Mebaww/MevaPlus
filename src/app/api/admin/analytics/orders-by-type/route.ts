import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import {
  formatDayLabel,
  formatMonthLabel,
  getAnalyticsRange,
  getDayKeys,
  getMonthKey,
  normalizeTimeRange,
} from "@/lib/analytics-range";
import type { OrdersByTypeItem } from "@/types/analytics";

type QueryRow = {
  day: string;
  type: string;
  quantity: number | string;
};

export async function GET(request: Request) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { searchParams } = new URL(request.url);
  const timeRange = normalizeTimeRange(searchParams.get("timeRange"));
  const range = getAnalyticsRange(timeRange);

  try {
    const rows = await prisma.$queryRaw<QueryRow[]>`
      WITH paid_visits AS (
        SELECT t."visitId", MIN(t."createdAt") AS paid_at
        FROM "Transaction" t
        WHERE t."restaurantId" = ${context.restaurantId}
          AND t."createdAt" >= ${range.currentStart}
          AND t."createdAt" <= ${range.currentEnd}
        GROUP BY t."visitId"
      )
      SELECT to_char(
               timezone('Africa/Addis_Ababa', pv.paid_at AT TIME ZONE 'UTC'),
               'YYYY-MM-DD'
             ) AS day,
             v.type::text AS type,
             COALESCE(SUM(oi.quantity), 0)::int AS quantity
      FROM paid_visits pv
      JOIN "Visit" v ON v.id = pv."visitId"
      JOIN "Order" o ON o."visitId" = v.id
      JOIN "OrderItem" oi ON oi."orderId" = o.id AND oi."isVoided" = false
      WHERE v."restaurantId" = ${context.restaurantId}
        AND o."restaurantId" = ${context.restaurantId}
        AND o.status <> 'cancelled'
      GROUP BY day, v.type
      ORDER BY day
    `;

    const dataByKey = new Map<string, { dineIn: number; delivery: number }>();
    for (const row of rows) {
      if (!dataByKey.has(row.day)) {
        dataByKey.set(row.day, { dineIn: 0, delivery: 0 });
      }
      const entry = dataByKey.get(row.day)!;
      const quantity = Number(row.quantity) || 0;

      if (row.type === "dine_in") entry.dineIn += quantity;
      else if (row.type === "delivery") entry.delivery += quantity;
    }

    const dailyData = getDayKeys(range).map((key) => {
      const entry = dataByKey.get(key) || { dineIn: 0, delivery: 0 };
      return {
        key,
        period: formatDayLabel(key),
        dineIn: entry.dineIn,
        delivery: entry.delivery,
        total: entry.dineIn + entry.delivery,
      };
    });

    if (timeRange === "7d" || timeRange === "lastMonth") {
      return jsonSuccess<OrdersByTypeItem[]>(
        dailyData.map(({ period, dineIn, delivery, total }) => ({
          period,
          dineIn,
          delivery,
          total,
        }))
      );
    }

    if (timeRange === "30d") {
      const weeklyData: OrdersByTypeItem[] = [];
      let chunkStartIndex = 0;

      for (let index = 0; index < dailyData.length; index++) {
        const isWeekEnd =
          (index + 1) % 7 === 0 || index === dailyData.length - 1;
        if (!isWeekEnd) continue;

        const weekChunk = dailyData.slice(chunkStartIndex, index + 1);
        const weekTotal = weekChunk.reduce(
          (sum, day) => ({
            dineIn: sum.dineIn + day.dineIn,
            delivery: sum.delivery + day.delivery,
            total: sum.total + day.total,
          }),
          { dineIn: 0, delivery: 0, total: 0 }
        );

        const startDate = weekChunk[0];
        const endDate = weekChunk[weekChunk.length - 1];
        weeklyData.push({
          period: `${startDate.period}-${endDate.period}`,
          ...weekTotal,
        });
        chunkStartIndex = index + 1;
      }

      return jsonSuccess<OrdersByTypeItem[]>(weeklyData);
    }

    const monthlyMap = new Map<string, OrdersByTypeItem>();
    for (const day of dailyData) {
      const monthKey = getMonthKey(day.key);
      const entry = monthlyMap.get(monthKey) || {
        period: formatMonthLabel(monthKey),
        dineIn: 0,
        delivery: 0,
        total: 0,
      };
      entry.dineIn += day.dineIn;
      entry.delivery += day.delivery;
      entry.total += day.total;
      monthlyMap.set(monthKey, entry);
    }

    return jsonSuccess<OrdersByTypeItem[]>(
      [...monthlyMap.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([, value]) => value)
    );
  } catch (error) {
    console.error("API Error: Failed to fetch order type analytics", error);
    return jsonError("Failed to fetch analytics", 500);
  }
}
