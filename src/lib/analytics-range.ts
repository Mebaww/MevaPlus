const ALLOWED_TIME_RANGES = [
  "7d",
  "30d",
  "lastMonth",
  "90d",
  "180d",
  "365d",
] as const;

export type TimeRange = (typeof ALLOWED_TIME_RANGES)[number];
export type AnalyticsGranularity = "day" | "week" | "month";

const ALLOWED_TIME_RANGE_SET: ReadonlySet<string> = new Set(ALLOWED_TIME_RANGES);
const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export type AnalyticsRange = {
  timeRange: TimeRange;
  granularity: AnalyticsGranularity;
  start: Date;
  end: Date;
  currentStart: Date;
  currentEnd: Date;
  previousStart: Date;
  previousEnd: Date;
  startWall: Date;
  endWall: Date;
};

export function normalizeTimeRange(value: unknown, fallback: TimeRange = "7d"): TimeRange {
  if (typeof value === "string" && ALLOWED_TIME_RANGE_SET.has(value)) {
    return value as TimeRange;
  }
  return fallback;
}

function toWallTime(date: Date): Date {
  return new Date(date.getTime() + ADDIS_OFFSET_MS);
}

function toUtcInstant(wallTime: Date): Date {
  return new Date(wallTime.getTime() - ADDIS_OFFSET_MS);
}

function startOfUTCDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function endOfUTCDay(date: Date): Date {
  return new Date(startOfUTCDay(date).getTime() + 24 * 60 * 60 * 1000 - 1);
}

function addUTCDays(date: Date, amount: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + amount);
  return result;
}

function startOfUTCMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function endOfUTCMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - 1);
}

function addUTCMonths(date: Date, amount: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1));
}

function startOfUTCWeek(date: Date): Date {
  const day = date.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;
  return addUTCDays(startOfUTCDay(date), -daysSinceMonday);
}

function getGranularity(days: number): AnalyticsGranularity {
  if (days <= 7) return "day";
  if (days <= 30) return "week";
  return "month";
}

export function getAnalyticsRange(timeRange: TimeRange, now = new Date()): AnalyticsRange {
  const nowWall = toWallTime(now);

  if (timeRange === "lastMonth") {
    const lastMonth = addUTCMonths(startOfUTCMonth(nowWall), -1);
    const previousMonth = addUTCMonths(lastMonth, -1);
    const startWall = startOfUTCMonth(lastMonth);
    const endWall = endOfUTCMonth(lastMonth);

    return {
      timeRange,
      granularity: "day",
      start: toUtcInstant(startWall),
      end: toUtcInstant(endWall),
      currentStart: toUtcInstant(startWall),
      currentEnd: toUtcInstant(endWall),
      previousStart: toUtcInstant(startOfUTCMonth(previousMonth)),
      previousEnd: toUtcInstant(endOfUTCMonth(previousMonth)),
      startWall,
      endWall,
    };
  }

  const days = Number.parseInt(timeRange.replace("d", ""), 10);
  const startWall = addUTCDays(startOfUTCDay(nowWall), -(days - 1));
  const endWall = new Date(nowWall);
  const currentStart = toUtcInstant(startWall);
  const currentEnd = toUtcInstant(endWall);
  const duration = currentEnd.getTime() - currentStart.getTime();
  const previousEnd = new Date(currentStart.getTime() - 1);
  const previousStart = new Date(previousEnd.getTime() - duration);

  return {
    timeRange,
    granularity: getGranularity(days),
    start: currentStart,
    end: currentEnd,
    currentStart,
    currentEnd,
    previousStart,
    previousEnd,
    startWall,
    endWall,
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKey(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function getBucketKey(date: Date, granularity: AnalyticsGranularity): string {
  if (granularity === "day") return dateKey(date);
  if (granularity === "week") return dateKey(startOfUTCWeek(date));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

export function getBucketKeys(range: AnalyticsRange): string[] {
  const keys: string[] = [];
  const { granularity, startWall, endWall } = range;

  let cursor =
    granularity === "day"
      ? startOfUTCDay(startWall)
      : granularity === "week"
        ? startOfUTCWeek(startWall)
        : startOfUTCMonth(startWall);

  const finalCursor =
    granularity === "day"
      ? startOfUTCDay(endWall)
      : granularity === "week"
        ? startOfUTCWeek(endWall)
        : startOfUTCMonth(endWall);

  while (cursor <= finalCursor) {
    keys.push(getBucketKey(cursor, granularity));

    if (granularity === "day") cursor = addUTCDays(cursor, 1);
    else if (granularity === "week") cursor = addUTCDays(cursor, 7);
    else cursor = addUTCMonths(cursor, 1);
  }

  return keys;
}

const KEY_PATTERN = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/;

function parseKey(key: string): Date | null {
  const match = KEY_PATTERN.exec(key);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = match[3] ? Number(match[3]) : 1;
  const date = new Date(Date.UTC(year, month, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export function formatBucketLabel(key: string, granularity: AnalyticsGranularity): string {
  const date = parseKey(key);
  if (!date) return key;

  if (granularity === "month") {
    return `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  }

  if (granularity === "week") {
    const end = addUTCDays(date, 6);
    return `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()} - ${MONTH_NAMES[end.getUTCMonth()]} ${end.getUTCDate()}`;
  }

  return `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

export function formatDayLabel(key: string): string {
  return formatBucketLabel(key, "day");
}

export function formatMonthLabel(key: string): string {
  return formatBucketLabel(key, "month");
}

export function addDaysToKey(key: string, amount: number): string {
  const date = parseKey(key);
  return date ? dateKey(addUTCDays(date, amount)) : key;
}

export function getMonthKey(key: string): string {
  const date = parseKey(key);
  return date ? `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}` : key;
}

export function getDayKeys(range: AnalyticsRange): string[] {
  const keys: string[] = [];
  let cursor = startOfUTCDay(range.startWall);
  const finalCursor = startOfUTCDay(range.endWall);

  while (cursor <= finalCursor) {
    keys.push(dateKey(cursor));
    cursor = addUTCDays(cursor, 1);
  }

  return keys;
}

export function getBusinessHour(date: Date): number {
  return toWallTime(date).getUTCHours();
}

export function formatHourRange(hour: number): string {
  const normalize = (value: number) => {
    const normalized = value % 24;
    const display = normalized % 12 || 12;
    return `${display}${normalized < 12 ? "AM" : "PM"}`;
  };

  return `${normalize(hour)} - ${normalize(hour + 1)}`;
}

export function calculateGrowthPercent(
  currentCents: number,
  previousCents: number
): number | null {
  if (previousCents === 0) return currentCents === 0 ? 0 : null;
  return ((currentCents - previousCents) / previousCents) * 100;
}
