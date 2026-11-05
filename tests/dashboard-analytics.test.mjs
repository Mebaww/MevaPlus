import test from "node:test";
import assert from "node:assert/strict";
import { combineDashboardAnalytics } from "../src/lib/dashboard-analytics.ts";

const revenue = {
  data: [
    { date: "2026-10-23", label: "Oct 23", dineIn: 100, delivery: 50, total: 150 },
  ],
  growth: 12.5,
  totalRevenue: 150,
  peakOrderingHour: "7PM - 8PM",
};

const topDishes = [{ label: "Doro Wat", quantity: 9 }];

const ordersByType = [
  { period: "Oct 19 - Oct 25", dineIn: 12, delivery: 4, total: 16 },
];

function fulfilled(value) {
  return { status: "fulfilled", value };
}

function rejected(reason = new Error("query failed")) {
  return { status: "rejected", reason };
}

test("returns every panel when all queries succeed", () => {
  const result = combineDashboardAnalytics(
    fulfilled(revenue),
    fulfilled(topDishes),
    fulfilled(ordersByType)
  );

  assert.deepEqual(result.revenue, revenue);
  assert.deepEqual(result.topDishes, topDishes);
  assert.deepEqual(result.ordersByType, ordersByType);
  assert.deepEqual(result.errors, {
    revenue: false,
    topDishes: false,
    ordersByType: false,
  });
});

test("never turns a failed revenue query into zero revenue", () => {
  const result = combineDashboardAnalytics(
    rejected(),
    fulfilled(topDishes),
    fulfilled(ordersByType)
  );

  assert.equal(result.revenue, null);
  assert.equal(result.errors.revenue, true);
  assert.deepEqual(result.topDishes, topDishes);
  assert.deepEqual(result.ordersByType, ordersByType);
});

test("keeps successful revenue when only a secondary panel fails", () => {
  const result = combineDashboardAnalytics(
    fulfilled(revenue),
    rejected(),
    rejected()
  );

  assert.deepEqual(result.revenue, revenue);
  assert.equal(result.topDishes, null);
  assert.equal(result.ordersByType, null);
  assert.deepEqual(result.errors, {
    revenue: false,
    topDishes: true,
    ordersByType: true,
  });
});

test("reports each panel failure independently", () => {
  const result = combineDashboardAnalytics(
    rejected(),
    rejected(),
    rejected()
  );

  assert.equal(result.revenue, null);
  assert.equal(result.topDishes, null);
  assert.equal(result.ordersByType, null);
  assert.deepEqual(result.errors, {
    revenue: true,
    topDishes: true,
    ordersByType: true,
  });
});
