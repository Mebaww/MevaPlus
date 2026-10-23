import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import {
  calculateGrowthPercent,
  formatBucketLabel,
  formatHourRange,
  getAnalyticsRange,
  getBucketKey,
  getBucketKeys,
  normalizeTimeRange,
} from "@/lib/analytics-range";
import { fromCents, toCents } from "@/lib/money";
import type { RevenueAnalyticsData, RevenueChartPoint } from "@/types/analytics";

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

export async function GET(request: Request) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { searchParams } = new URL(request.url);
  const timeRange = normalizeTimeRange(searchParams.get("timeRange"));
  const range = getAnalyticsRange(timeRange);
  const bucketUnit =
    range.granularity === "day"
      ? "day"
      : range.granularity === "week"
        ? "week"
        : "month";

  try {
    const [rows, totals, peakRows] = await Promise.all([
      prisma.$queryRaw<RevenueBucketRow[]>`
        SELECT date_trunc(
                 ${bucketUnit},
                 timezone('Africa/Addis_Ababa', t."createdAt" AT TIME ZONE 'UTC')
               ) AS bucket,
               v.type::text AS type,
               ROUND(SUM(t.amount::numeric), 2)::text AS total
        FROM "Transaction" t
        JOIN "Visit" v ON v.id = t."visitId"
        WHERE t."restaurantId" = ${context.restaurantId}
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
        WHERE t."restaurantId" = ${context.restaurantId}
          AND (
            (t."createdAt" >= ${range.currentStart} AND t."createdAt" <= ${range.currentEnd})
            OR
            (t."createdAt" >= ${range.previousStart} AND t."createdAt" <= ${range.previousEnd})
          )
      `,
      prisma.$queryRaw<PeakRow[]>`
        SELECT EXTRACT(
                 HOUR FROM timezone(
                   'Africa/Addis_Ababa',
                   o."createdAt" AT TIME ZONE 'UTC'
                 )
               )::int AS hour,
               COUNT(*)::int AS count
        FROM "Order" o
        WHERE o."restaurantId" = ${context.restaurantId}
          AND o.status <> 'cancelled'
          AND o."createdAt" >= ${range.currentStart}
          AND o."createdAt" <= ${range.currentEnd}
          AND EXISTS (
            SELECT 1
            FROM "Transaction" t
            WHERE t."visitId" = o."visitId"
              AND t."restaurantId" = ${context.restaurantId}
          )
        GROUP BY hour
        ORDER BY count DESC, hour ASC
        LIMIT 1
      `,
    ]);

    const bucketTotals = new Map<string, { dineInCents: number; deliveryCents: number }>();
    for (const row of rows) {
      const key = getBucketKey(new Date(row.bucket), range.granularity);
      const entry = bucketTotals.get(key) || {
        dineInCents: 0,
        deliveryCents: 0,
      };
      const amountCents = parseCents(row.total);

      if (row.type === "dine_in") entry.dineInCents += amountCents;
      else if (row.type === "delivery") entry.deliveryCents += amountCents;

      bucketTotals.set(key, entry);
    }

    const chartData: RevenueChartPoint[] = getBucketKeys(range).map((key) => {
      const entry = bucketTotals.get(key) || {
        dineInCents: 0,
        deliveryCents: 0,
      };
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
    const growth = calculateGrowthPercent(currentCents, previousCents);

    const peakOrderingHour =
      peakRows.length > 0 ? formatHourRange(Number(peakRows[0].hour)) : "N/A";

    const result: RevenueAnalyticsData = {
      data: chartData,
      growth,
      totalRevenue: fromCents(currentCents),
      peakOrderingHour,
    };

    return jsonSuccess<RevenueAnalyticsData>(result);
  } catch (error) {
    console.error("API Error: Failed to fetch analytics data", error);
    return jsonError("Failed to fetch analytics", 500);
  }
}
