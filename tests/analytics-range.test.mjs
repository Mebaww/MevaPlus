import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateGrowthPercent,
  formatBucketLabel,
  formatHourRange,
  formatTimeRangeLabel,
  getAnalyticsRange,
  getBucketKeyFromDayKey,
  getBucketKeys,
  getDayKeys,
  getTimeRangeGranularity,
  normalizeTimeRange,
} from "../src/lib/analytics-range.ts";

test("accepts supported analytics ranges", () => {
  for (const value of ["7d", "30d", "lastMonth", "90d", "180d", "365d"]) {
    assert.equal(normalizeTimeRange(value), value);
  }
});

test("rejects unbounded or unknown analytics ranges", () => {
  assert.equal(normalizeTimeRange("999999d"), "7d");
  assert.equal(normalizeTimeRange("1y"), "7d");
  assert.equal(normalizeTimeRange(null), "7d");
});

test("normalizes an invalid range before computing boundaries", () => {
  const range = getAnalyticsRange(
    "999999d",
    new Date("2026-10-23T20:30:00.000Z")
  );

  assert.equal(range.timeRange, "7d");
  assert.equal(range.granularity, "day");
  assert.deepEqual(getBucketKeys(range), [
    "2026-10-17",
    "2026-10-18",
    "2026-10-19",
    "2026-10-20",
    "2026-10-21",
    "2026-10-22",
    "2026-10-23",
  ]);
});

test("uses Addis Ababa calendar days for rolling ranges", () => {
  const now = new Date("2026-10-23T20:30:00.000Z");
  const range = getAnalyticsRange("7d", now);

  assert.equal(range.start.toISOString(), "2026-10-16T21:00:00.000Z");
  assert.equal(range.end.toISOString(), now.toISOString());
  assert.equal(range.granularity, "day");
  assert.deepEqual(getBucketKeys(range), [
    "2026-10-17",
    "2026-10-18",
    "2026-10-19",
    "2026-10-20",
    "2026-10-21",
    "2026-10-22",
    "2026-10-23",
  ]);
});

test("rolls over at midnight in Addis Ababa, not UTC", () => {
  const now = new Date("2026-10-23T21:30:00.000Z");
  const range = getAnalyticsRange("7d", now);

  assert.equal(range.start.toISOString(), "2026-10-17T21:00:00.000Z");
  assert.deepEqual(getBucketKeys(range), [
    "2026-10-18",
    "2026-10-19",
    "2026-10-20",
    "2026-10-21",
    "2026-10-22",
    "2026-10-23",
    "2026-10-24",
  ]);
});

test("compares an equal elapsed previous period", () => {
  const now = new Date("2026-10-23T20:30:00.000Z");
  const range = getAnalyticsRange("7d", now);
  const currentDuration = range.currentEnd.getTime() - range.currentStart.getTime();
  const previousDuration = range.previousEnd.getTime() - range.previousStart.getTime();

  assert.equal(previousDuration, currentDuration);
  assert.equal(range.previousEnd.getTime(), range.currentStart.getTime() - 1);
});

test("uses complete calendar months for lastMonth", () => {
  const range = getAnalyticsRange(
    "lastMonth",
    new Date("2026-01-15T12:00:00.000Z")
  );

  assert.equal(range.currentStart.toISOString(), "2025-11-30T21:00:00.000Z");
  assert.equal(range.currentEnd.toISOString(), "2025-12-31T20:59:59.999Z");
  assert.equal(range.previousStart.toISOString(), "2025-10-31T21:00:00.000Z");
  assert.equal(range.previousEnd.toISOString(), "2025-11-30T20:59:59.999Z");
});

test("chooses chart granularity by range length", () => {
  const now = new Date("2026-10-23T20:30:00.000Z");
  assert.equal(getAnalyticsRange("7d", now).granularity, "day");
  assert.equal(getAnalyticsRange("30d", now).granularity, "week");
  assert.equal(getAnalyticsRange("90d", now).granularity, "month");
  assert.equal(getAnalyticsRange("365d", now).granularity, "month");
});

test("formats bucket labels and hour ranges", () => {
  assert.equal(formatBucketLabel("2026-10-23", "day"), "Oct 23");
  assert.equal(formatBucketLabel("2026-10-19", "week"), "Oct 19 - Oct 25");
  assert.equal(formatBucketLabel("2026-02", "month"), "Feb 2026");
  assert.equal(formatHourRange(0), "12AM - 1AM");
  assert.equal(formatHourRange(11), "11AM - 12PM");
  assert.equal(formatHourRange(12), "12PM - 1PM");
  assert.equal(formatHourRange(23), "11PM - 12AM");
});

test("growth is undefined when the previous period had no revenue", () => {
  assert.equal(calculateGrowthPercent(0, 0), 0);
  assert.equal(calculateGrowthPercent(10000, 0), null);
  assert.equal(calculateGrowthPercent(15000, 10000), 50);
  assert.equal(calculateGrowthPercent(5000, 10000), -50);
});

test("exposes one granularity decision for server and client", () => {
  const now = new Date("2026-10-23T20:30:00.000Z");
  for (const timeRange of ["7d", "30d", "lastMonth", "90d", "180d", "365d"]) {
    assert.equal(
      getTimeRangeGranularity(timeRange),
      getAnalyticsRange(timeRange, now).granularity
    );
  }
});

test("last month label follows Addis Ababa, not the browser clock", () => {
  // 2025-12-31T22:00Z is already 2026-01-01 01:00 in Addis Ababa.
  assert.equal(
    formatTimeRangeLabel("lastMonth", new Date("2025-12-31T22:00:00.000Z")),
    "Dec 2025"
  );
  // 2026-01-01T00:30Z is 2026-01-01 03:30 in Addis Ababa.
  assert.equal(
    formatTimeRangeLabel("lastMonth", new Date("2026-01-01T00:30:00.000Z")),
    "Dec 2025"
  );
  assert.equal(formatTimeRangeLabel("30d"), "Last 30 days");
});

test("maps SQL day keys into the same buckets as the revenue chart", () => {
  // 2026-10-19 is a Monday.
  assert.equal(getBucketKeyFromDayKey("2026-10-19", "day"), "2026-10-19");
  assert.equal(getBucketKeyFromDayKey("2026-10-19", "week"), "2026-10-19");
  assert.equal(getBucketKeyFromDayKey("2026-10-25", "week"), "2026-10-19");
  assert.equal(getBucketKeyFromDayKey("2026-10-26", "week"), "2026-10-26");
  assert.equal(getBucketKeyFromDayKey("2026-10-19", "month"), "2026-10");
});

test("30-day revenue buckets are Monday-based calendar weeks", () => {
  const now = new Date("2026-10-23T20:30:00.000Z");
  const range = getAnalyticsRange("30d", now);
  const keys = getBucketKeys(range);

  assert.equal(range.granularity, "week");
  assert.equal(keys[0], "2026-09-21");
  for (const key of keys) {
    const date = new Date(`${key}T00:00:00.000Z`);
    assert.equal(date.getUTCDay(), 1);
  }
});

test("orders-by-type day keys aggregate into the revenue week buckets", () => {
  const range = getAnalyticsRange(
    "30d",
    new Date("2026-10-23T20:30:00.000Z")
  );
  const weekKeys = getBucketKeys(range);
  const dayKeys = getDayKeys(range);

  assert.equal(dayKeys.length, 30);
  for (const dayKey of dayKeys) {
    assert.ok(
      weekKeys.includes(getBucketKeyFromDayKey(dayKey, "week")),
      `${dayKey} should map into one of the revenue week buckets`
    );
  }
});

test("monthly buckets stay ordered across a year boundary", () => {
  const range = getAnalyticsRange(
    "90d",
    new Date("2026-01-15T12:00:00.000Z")
  );

  assert.equal(range.granularity, "month");
  assert.deepEqual(getBucketKeys(range), [
    "2025-10",
    "2025-11",
    "2025-12",
    "2026-01",
  ]);
});

test("lastMonth handles leap-year February", () => {
  const range = getAnalyticsRange(
    "lastMonth",
    new Date("2024-03-15T12:00:00.000Z")
  );

  assert.equal(range.currentStart.toISOString(), "2024-01-31T21:00:00.000Z");
  assert.equal(range.currentEnd.toISOString(), "2024-02-29T20:59:59.999Z");
});
