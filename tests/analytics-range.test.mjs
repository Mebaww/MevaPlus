import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateGrowthPercent,
  formatBucketLabel,
  formatHourRange,
  getAnalyticsRange,
  getBucketKeys,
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
