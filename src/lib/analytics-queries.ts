import prisma from "@/lib/prisma";
import {
  calculateGrowthPercent,
  formatBucketLabel,
  formatDayLabel,
  formatHourRange,
  formatMonthLabel,
  getAnalyticsRange,
  getBucketKey,
  getBucketKeys,
  getDayKeys,
  getMonthKey,
  type TimeRange,
} from "@/lib/analytics-range";
import { fromCents, toCents } from "@/lib/money";
import type {
  OrdersByTypeItem,
  RevenueAnalyticsData,
  RevenueChartPoint,
  TopDishItem,
} from "@/types/analytics";

/**
 * Shared analytics queries.
 *
 * The HTTP routes authenticate the caller and delegate here, while the
 * server-rendered dashboards call these functions directly. That keeps the
 * dashboard from issuing an HTTP request to its own API and guarantees both
 * entry points run exactly the same, typed query.
 */

function parseCents(value: unknown): number {
  const cents = toCents(value as number | string);
  if (cents === null) throw new Error("INVALID_ANALYTICS_AMOUNT");
  return cents;
}

type RevenueBucketRow = {
  bucket: Date | string;
  type: string;
  total: string;
};

type TotalsRow = {
  current_total: string;
  previous_total: string;
};

type PeakRow = {
  hour: number;
  count: number;
};

export async function getRevenueAnalytics(
  restaurantId: number,
  timeRange: TimeRange
): Promise<RevenueAnalyticsData> {
  const range = getAnalyticsRange(timeRange);
  const bucketUnit =
    range.granularity === "day"
      ? "day"
      : range.granularity === "week"
        ? "week"
        : "month";

  const [rows, totals, peakRows] = await Promise.all([
    prisma.$queryRaw<RevenueBucketRow[]>`
      SELECT date_trunc(
               ${bucketUnit},
               (t."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Addis_Ababa'
             ) AS bucket,
             v.type::text AS type,
             ROUND(SUM(t.amount::numeric), 2)::text AS total
      FROM "Transaction" t
      JOIN "Visit" v ON v.id = t."visitId"
      WHERE t."restaurantId" = ${restaurantId}
        AND t."createdAt" >= ${range.currentStart}
        AND t."createdAt" <= ${range.currentEnd}
      GROUP BY bucket, v.type
      ORDER BY bucket
    `,
    prisma.$queryRaw<TotalsRow[]>`
      SELECT
        COALESCE(
          ROUND(SUM(t.amount::numeric) FILTER (
            WHERE t."createdAt" >= ${range.currentStart}
              AND t."createdAt" <= ${range.currentEnd}
          ), 2),
          0
        )::text AS current_total,
        COALESCE(
          ROUND(SUM(t.amount::numeric) FILTER (
            WHERE t."createdAt" >= ${range.previousStart}
              AND t."createdAt" <= ${range.previousEnd}
          ), 2),
          0
        )::text AS previous_total
      FROM "Transaction" t
      WHERE t."restaurantId" = ${restaurantId}
        AND (
          (t."createdAt" >= ${range.currentStart} AND t."createdAt" <= ${range.currentEnd})
          OR
          (t."createdAt" >= ${range.previousStart} AND t."createdAt" <= ${range.previousEnd})
        )
    `,
    prisma.$queryRaw<PeakRow[]>`
      SELECT EXTRACT(
               HOUR FROM (o."createdAt" AT TIME ZONE 'UTC')
                 AT TIME ZONE 'Africa/Addis_Ababa'
             )::int AS hour,
             COUNT(*)::int AS count
      FROM "Order" o
      WHERE o."restaurantId" = ${restaurantId}
        AND o.status <> 'cancelled'
        AND o."createdAt" >= ${range.currentStart}
        AND o."createdAt" <= ${range.currentEnd}
        AND EXISTS (
          SELECT 1
          FROM "Transaction" t
          WHERE t."visitId" = o."visitId"
            AND t."restaurantId" = ${restaurantId}
        )
      GROUP BY hour
      ORDER BY count DESC, hour ASC
      LIMIT 1
    `,
  ]);

  const bucketTotals = new Map<
    string,
    { dineInCents: number; deliveryCents: number }
  >();
  for (const row of rows) {
    const key = getBucketKey(new Date(row.bucket), range.granularity);
    const entry = bucketTotals.get(key) || { dineInCents: 0, deliveryCents: 0 };
    const amountCents = parseCents(row.total);

    if (row.type === "dine_in") entry.dineInCents += amountCents;
    else if (row.type === "delivery") entry.deliveryCents += amountCents;

    bucketTotals.set(key, entry);
  }

  const chartData: RevenueChartPoint[] = getBucketKeys(range).map((key) => {
    const entry = bucketTotals.get(key) || { dineInCents: 0, deliveryCents: 0 };
    const dineIn = fromCents(entry.dineInCents);
    const delivery = fromCents(entry.deliveryCents);

    return {
      date: key,
      dineIn,
      delivery,
      total: fromCents(entry.dineInCents + entry.deliveryCents),
      label: formatBucketLabel(key, range.granularity),
    };
  });

  const currentCents = parseCents(totals[0]?.current_total ?? 0);
  const previousCents = parseCents(totals[0]?.previous_total ?? 0);

  return {
    data: chartData,
    growth: calculateGrowthPercent(currentCents, previousCents),
    totalRevenue: fromCents(currentCents),
    peakOrderingHour:
      peakRows.length > 0 ? formatHourRange(Number(peakRows[0].hour)) : "N/A",
  };
}

export async function getTopDishes(
  restaurantId: number,
  timeRange: TimeRange,
  take = 6
): Promise<TopDishItem[]> {
  const range = getAnalyticsRange(timeRange);

  const grouped = await prisma.orderItem.groupBy({
    by: ["dishId"],
    where: {
      isVoided: false,
      order: {
        restaurantId,
        status: { not: "cancelled" },
        createdAt: { gte: range.currentStart, lte: range.currentEnd },
        visit: {
          transactions: {
            some: {
              restaurantId,
            },
          },
        },
      },
    },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take,
  });

  if (grouped.length === 0) return [];

  const dishes = await prisma.dish.findMany({
    where: {
      id: { in: grouped.map((entry) => entry.dishId) },
      restaurantId,
    },
    select: { id: true, name: true },
  });
  const names = new Map(dishes.map((dish) => [dish.id, dish.name]));

  return grouped.map((entry) => ({
    label: names.get(entry.dishId) || "Unknown",
    quantity: entry._sum.quantity || 0,
  }));
}

type OrdersByTypeRow = {
  day: string;
  type: string;
  quantity: number | string;
};

export async function getOrdersByType(
  restaurantId: number,
  timeRange: TimeRange
): Promise<OrdersByTypeItem[]> {
  const range = getAnalyticsRange(timeRange);

  const rows = await prisma.$queryRaw<OrdersByTypeRow[]>`
    WITH paid_visits AS (
      SELECT t."visitId", MIN(t."createdAt") AS paid_at
      FROM "Transaction" t
      WHERE t."restaurantId" = ${restaurantId}
        AND t."createdAt" >= ${range.currentStart}
        AND t."createdAt" <= ${range.currentEnd}
      GROUP BY t."visitId"
    )
    SELECT to_char(
             (pv.paid_at AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Addis_Ababa',
             'YYYY-MM-DD'
           ) AS day,
           v.type::text AS type,
           COALESCE(SUM(oi.quantity), 0)::int AS quantity
    FROM paid_visits pv
    JOIN "Visit" v ON v.id = pv."visitId"
    JOIN "Order" o ON o."visitId" = v.id
    JOIN "OrderItem" oi ON oi."orderId" = o.id AND oi."isVoided" = false
    WHERE v."restaurantId" = ${restaurantId}
      AND o."restaurantId" = ${restaurantId}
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
    return dailyData.map(({ period, dineIn, delivery, total }) => ({
      period,
      dineIn,
      delivery,
      total,
    }));
  }

  if (timeRange === "30d") {
    const weeklyData: OrdersByTypeItem[] = [];
    let chunkStartIndex = 0;

    for (let index = 0; index < dailyData.length; index++) {
      const isWeekEnd = (index + 1) % 7 === 0 || index === dailyData.length - 1;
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

    return weeklyData;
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

  return [...monthlyMap.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, value]) => value);
}
