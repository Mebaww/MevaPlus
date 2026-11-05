/**
 * Opt-in integration tests for the real analytics SQL.
 *
 * These run only when ANALYTICS_TEST_DATABASE_URL points at a disposable
 * Postgres database whose schema has already been migrated:
 *
 *   ANALYTICS_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:55432/meva_analytics_test \
 *     npx prisma migrate deploy
 *   ANALYTICS_TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:55432/meva_analytics_test \
 *     npm run test:analytics
 *
 * Safety rules:
 *   - No Prisma module is imported until the opt-in guard has passed, so a
 *     normal `npm test` can never connect to the application database.
 *   - The URL is refused when it resolves to the same database as DATABASE_URL.
 *   - The database name must contain "test" unless
 *     ANALYTICS_TEST_ALLOW_NON_TEST_DB=1 is set explicitly.
 *
 * The fixture pins `now` to 2026-10-25T12:00:00Z (Addis Ababa 15:00) and
 * includes payments on both sides of the Addis midnight and Monday boundaries.
 */

import test from "node:test";
import assert from "node:assert/strict";

const TEST_URL = process.env.ANALYTICS_TEST_DATABASE_URL;
const APP_URL = process.env.DATABASE_URL;
const ALLOW_NON_TEST_DB = process.env.ANALYTICS_TEST_ALLOW_NON_TEST_DB === "1";

function connectionIdentity(value) {
  try {
    const url = new URL(value);
    return {
      host: url.hostname.toLowerCase(),
      port: url.port || "5432",
      database: decodeURIComponent(url.pathname.replace(/^\//, "")).toLowerCase(),
    };
  } catch {
    return null;
  }
}

function skipReason() {
  if (!TEST_URL) {
    return "ANALYTICS_TEST_DATABASE_URL is not set";
  }

  const testIdentity = connectionIdentity(TEST_URL);
  if (!testIdentity) {
    return "ANALYTICS_TEST_DATABASE_URL is not a valid Postgres URL";
  }

  const appIdentity = APP_URL ? connectionIdentity(APP_URL) : null;
  if (
    appIdentity &&
    appIdentity.host === testIdentity.host &&
    appIdentity.port === testIdentity.port &&
    appIdentity.database === testIdentity.database
  ) {
    return "ANALYTICS_TEST_DATABASE_URL points at the application database";
  }

  if (!ALLOW_NON_TEST_DB && !testIdentity.database.includes("test")) {
    return "test database name must contain \"test\" (set ANALYTICS_TEST_ALLOW_NON_TEST_DB=1 to override)";
  }

  return undefined;
}

const SKIP = skipReason();

const NOW = new Date("2026-10-25T12:00:00.000Z");

const DINE_IN = "dine_in";
const DELIVERY = "delivery";

function iso(value) {
  return new Date(value);
}

function createTracker() {
  return {
    userIds: [],
    restaurantIds: [],
    dishIds: [],
    visitIds: [],
    orderIds: [],
  };
}

async function createRestaurant(prisma, state, name, email) {
  const user = await prisma.user.create({
    data: {
      name: `${name} Owner`,
      email,
      password: "not-a-real-password-hash",
      personalPhone: "0000000000",
      role: "owner",
    },
  });
  state.userIds.push(user.id);

  const restaurant = await prisma.restaurant.create({
    data: {
      name,
      primaryPhone: "0000000000",
      ownerId: user.id,
    },
  });
  state.restaurantIds.push(restaurant.id);

  return { userId: user.id, restaurantId: restaurant.id };
}

async function createDish(prisma, state, restaurantId, name, price) {
  const dish = await prisma.dish.create({
    data: {
      name,
      image: "test.png",
      price,
      restaurantId,
    },
  });
  state.dishIds.push(dish.id);
  return dish.id;
}

/**
 * Creates one visit with orders/items and an optional payment.
 *
 * `orders[].items[]` accepts the OrderItem fields directly. The database
 * trigger keeps Order.total in sync with non-voided items.
 */
async function createVisit(prisma, state, fixture, { type, orders, payment }) {
  const firstOrderAt = orders[0]?.createdAt
    ? iso(orders[0].createdAt)
    : iso("2026-10-24T12:00:00.000Z");

  const visit = await prisma.visit.create({
    data: {
      restaurantId: fixture.restaurantId,
      type,
      status: payment ? "paid" : "active",
      startedAt: firstOrderAt,
      paidAt: payment ? iso(payment.createdAt) : null,
    },
  });
  state.visitIds.push(visit.id);

  for (const order of orders) {
    const created = await prisma.order.create({
      data: {
        restaurantId: fixture.restaurantId,
        userId: fixture.userId,
        visitId: visit.id,
        type: order.type ?? type,
        status: order.status ?? "served",
        guests: 1,
        total: 0,
        createdAt: iso(order.createdAt),
        items: {
          create: order.items.map((item) => ({
            ...item,
            createdAt: iso(item.createdAt ?? order.createdAt),
          })),
        },
      },
    });
    state.orderIds.push(created.id);
  }

  if (payment) {
    await prisma.transaction.create({
      data: {
        restaurantId: fixture.restaurantId,
        visitId: visit.id,
        amount: payment.amount,
        paymentType: "cash",
        createdAt: iso(payment.createdAt),
      },
    });
  }

  return visit;
}

async function createPrimaryFixture(prisma, state, restaurantId, userId) {
  const fixture = { restaurantId, userId };

  const doroWat = await createDish(prisma, state, restaurantId, "Doro Wat", 100);
  const shiro = await createDish(prisma, state, restaurantId, "Shiro", 60);
  const tibs = await createDish(prisma, state, restaurantId, "Tibs", 120);

  // Addis 2026-10-23 23:59:59: still the 23rd in Addis Ababa.
  // Contains a voided item that must never be counted.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-10-23T18:30:00.000Z",
        items: [
          { dishId: doroWat, name: "Doro Wat", quantity: 2, basePrice: 100, addOnsTotal: 0, totalPrice: 200 },
          { dishId: shiro, name: "Shiro", quantity: 1, basePrice: 60, addOnsTotal: 0, totalPrice: 60 },
          { dishId: shiro, name: "Shiro", quantity: 7, basePrice: 60, addOnsTotal: 0, totalPrice: 0, isVoided: true },
        ],
      },
    ],
    payment: { amount: 260, createdAt: "2026-10-23T20:59:59.000Z" },
  });

  // Addis 2026-10-24 00:00:00 exactly: the next Addis day, even though the
  // UTC date is still 2026-10-23. Includes a cancelled order.
  await createVisit(prisma, state, fixture, {
    type: DELIVERY,
    orders: [
      {
        createdAt: "2026-10-24T16:00:00.000Z",
        items: [
          { dishId: doroWat, name: "Doro Wat", quantity: 3, basePrice: 100, addOnsTotal: 0, totalPrice: 300 },
        ],
      },
      {
        createdAt: "2026-10-24T16:30:00.000Z",
        status: "cancelled",
        items: [
          { dishId: shiro, name: "Shiro", quantity: 100, basePrice: 60, addOnsTotal: 0, totalPrice: 6000 },
        ],
      },
    ],
    payment: { amount: 300, createdAt: "2026-10-23T21:00:00.000Z" },
  });

  // Order placed before the 7-day range but paid inside it. Dish sales must
  // follow the payment date, not the order date.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-10-18T10:00:00.000Z",
        items: [
          { dishId: tibs, name: "Tibs", quantity: 4, basePrice: 120, addOnsTotal: 0, totalPrice: 480 },
        ],
      },
    ],
    payment: { amount: 480, createdAt: "2026-10-24T09:00:00.000Z" },
  });

  // Second 7 PM order so the peak hour is unambiguous.
  await createVisit(prisma, state, fixture, {
    type: DELIVERY,
    orders: [
      {
        createdAt: "2026-10-24T16:30:00.000Z",
        items: [
          { dishId: shiro, name: "Shiro", quantity: 1, basePrice: 60, addOnsTotal: 0, totalPrice: 60 },
        ],
      },
    ],
    payment: { amount: 60, createdAt: "2026-10-24T16:45:00.000Z" },
  });

  // Unpaid visit inside the range: no revenue, dishes, order counts or peak.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-10-24T18:00:00.000Z",
        items: [
          { dishId: shiro, name: "Shiro", quantity: 10, basePrice: 60, addOnsTotal: 0, totalPrice: 600 },
        ],
      },
    ],
  });

  // Paid after `now`: outside every current range.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-10-25T11:00:00.000Z",
        items: [
          { dishId: shiro, name: "Shiro", quantity: 5, basePrice: 60, addOnsTotal: 0, totalPrice: 300 },
        ],
      },
    ],
    payment: { amount: 300, createdAt: "2026-10-25T13:00:00.000Z" },
  });

  // Previous 7-day period, but still inside the 30-day range.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-10-15T12:00:00.000Z",
        items: [
          { dishId: tibs, name: "Tibs", quantity: 1, basePrice: 120, addOnsTotal: 0, totalPrice: 120 },
        ],
      },
    ],
    payment: { amount: 120, createdAt: "2026-10-15T12:00:00.000Z" },
  });

  // Addis Sunday 2026-10-18 23:59:59: previous 7-day period, and the last
  // Addis day of the calendar week that starts Monday 2026-10-12.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-10-18T19:00:00.000Z",
        items: [
          { dishId: shiro, name: "Shiro", quantity: 3, basePrice: 60, addOnsTotal: 0, totalPrice: 180 },
        ],
      },
    ],
    payment: { amount: 180, createdAt: "2026-10-18T20:59:59.000Z" },
  });

  // Addis Monday 2026-10-19 00:00:00 exactly: first day of the next calendar
  // week, and inside the 7-day current period.
  await createVisit(prisma, state, fixture, {
    type: DELIVERY,
    orders: [
      {
        createdAt: "2026-10-18T22:00:00.000Z",
        items: [
          { dishId: shiro, name: "Shiro", quantity: 1, basePrice: 60, addOnsTotal: 0, totalPrice: 60 },
        ],
      },
    ],
    payment: { amount: 60, createdAt: "2026-10-18T21:00:00.000Z" },
  });
}

async function createLastMonthFixture(prisma, state, restaurantId, userId) {
  const fixture = { restaurantId, userId };
  const lentil = await createDish(prisma, state, restaurantId, "Lentil Stew", 50);

  // Addis 2026-09-30 23:59:59: belongs to September.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-09-30T18:00:00.000Z",
        items: [
          { dishId: lentil, name: "Lentil Stew", quantity: 2, basePrice: 50, addOnsTotal: 0, totalPrice: 100 },
        ],
      },
    ],
    payment: { amount: 100, createdAt: "2026-09-30T20:59:59.000Z" },
  });

  // Addis 2026-10-01 00:00:00 exactly: must not leak into September.
  await createVisit(prisma, state, fixture, {
    type: DINE_IN,
    orders: [
      {
        createdAt: "2026-09-30T22:00:00.000Z",
        items: [
          { dishId: lentil, name: "Lentil Stew", quantity: 1, basePrice: 50, addOnsTotal: 0, totalPrice: 50 },
        ],
      },
    ],
    payment: { amount: 50, createdAt: "2026-09-30T21:00:00.000Z" },
  });
}

async function createRoundingFixture(prisma, state, restaurantId, userId) {
  const fixture = { restaurantId, userId };
  const dish = await createDish(prisma, state, restaurantId, "Rounding Dish", 10);

  const cases = [
    { type: DINE_IN, createdAt: "2026-10-24T10:00:00.000Z", amount: 10.005, itemTotal: 10 },
    { type: DELIVERY, createdAt: "2026-10-24T11:00:00.000Z", amount: 20.004, itemTotal: 20 },
    { type: DINE_IN, createdAt: "2026-10-24T12:00:00.000Z", amount: 0.005, itemTotal: 0 },
  ];

  for (const entry of cases) {
    await createVisit(prisma, state, fixture, {
      type: entry.type,
      orders: [
        {
          createdAt: entry.createdAt,
          items: [
            {
              dishId: dish,
              name: "Rounding Dish",
              quantity: 1,
              basePrice: entry.itemTotal,
              addOnsTotal: 0,
              totalPrice: entry.itemTotal,
            },
          ],
        },
      ],
      payment: { amount: entry.amount, createdAt: entry.createdAt },
    });
  }
}

async function cleanup(prisma, state) {
  if (state.restaurantIds.length > 0) {
    const restaurantId = { in: state.restaurantIds };
    await prisma.transaction.deleteMany({ where: { restaurantId } });
    await prisma.orderItem.deleteMany({ where: { order: { restaurantId } } });
    await prisma.order.deleteMany({ where: { restaurantId } });
    await prisma.visit.deleteMany({ where: { restaurantId } });
    await prisma.dish.deleteMany({ where: { restaurantId } });
    await prisma.restaurant.deleteMany({ where: { id: { in: state.restaurantIds } } });
  }

  if (state.userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: state.userIds } } });
  }
}

function bucket(data) {
  return data.map((point) => ({
    date: point.date,
    label: point.label,
    dineIn: point.dineIn,
    delivery: point.delivery,
    total: point.total,
  }));
}

function orderBuckets(data) {
  return data.map((point) => ({
    period: point.period,
    dineIn: point.dineIn,
    delivery: point.delivery,
    total: point.total,
  }));
}

test(
  "analytics queries against a disposable Postgres database",
  { skip: SKIP },
  async (t) => {
    // Set the connection string before the Prisma client module is evaluated.
    process.env.DATABASE_URL = TEST_URL;

    const { default: prisma } = await import("../src/lib/prisma.ts");
    const {
      getOrdersByType,
      getRevenueAnalytics,
      getTopDishes,
    } = await import("../src/lib/analytics-queries.ts");

    const state = createTracker();
    t.after(async () => {
      try {
        await cleanup(prisma, state);
      } finally {
        await prisma.$disconnect();
      }
    });

    const suffix = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
    const primary = await createRestaurant(
      prisma,
      state,
      "Analytics Integration Test",
      `analytics-${suffix}@example.test`
    );
    await createPrimaryFixture(
      prisma,
      state,
      primary.restaurantId,
      primary.userId
    );

    const lastMonth = await createRestaurant(
      prisma,
      state,
      "Analytics Last Month Test",
      `analytics-last-month-${suffix}@example.test`
    );
    await createLastMonthFixture(
      prisma,
      state,
      lastMonth.restaurantId,
      lastMonth.userId
    );

    const rounding = await createRestaurant(
      prisma,
      state,
      "Analytics Rounding Test",
      `analytics-rounding-${suffix}@example.test`
    );
    await createRoundingFixture(
      prisma,
      state,
      rounding.restaurantId,
      rounding.userId
    );

    await t.test("7-day revenue uses Addis days and cash-basis totals", async () => {
      const result = await getRevenueAnalytics(primary.restaurantId, "7d", NOW);

      assert.equal(result.totalRevenue, 1160);
      assert.equal(
        Math.round(result.data.reduce((sum, point) => sum + point.total, 0) * 100),
        116000
      );
      assert.equal(result.growth, (1160 - 300) / 300 * 100);
      assert.equal(result.peakOrderingHour, "7PM - 8PM");
      assert.deepEqual(bucket(result.data), [
        { date: "2026-10-19", label: "Oct 19", dineIn: 0, delivery: 60, total: 60 },
        { date: "2026-10-20", label: "Oct 20", dineIn: 0, delivery: 0, total: 0 },
        { date: "2026-10-21", label: "Oct 21", dineIn: 0, delivery: 0, total: 0 },
        { date: "2026-10-22", label: "Oct 22", dineIn: 0, delivery: 0, total: 0 },
        { date: "2026-10-23", label: "Oct 23", dineIn: 260, delivery: 0, total: 260 },
        { date: "2026-10-24", label: "Oct 24", dineIn: 480, delivery: 360, total: 840 },
        { date: "2026-10-25", label: "Oct 25", dineIn: 0, delivery: 0, total: 0 },
      ]);
    });

    await t.test("7-day top dishes follow the payment date", async () => {
      const result = await getTopDishes(primary.restaurantId, "7d", 6, NOW);

      assert.deepEqual(result, [
        { label: "Doro Wat", quantity: 5 },
        { label: "Tibs", quantity: 4 },
        { label: "Shiro", quantity: 3 },
      ]);
    });

    await t.test("7-day orders by type use daily payment buckets", async () => {
      const result = await getOrdersByType(primary.restaurantId, "7d", NOW);

      assert.deepEqual(orderBuckets(result), [
        { period: "Oct 19", dineIn: 0, delivery: 1, total: 1 },
        { period: "Oct 20", dineIn: 0, delivery: 0, total: 0 },
        { period: "Oct 21", dineIn: 0, delivery: 0, total: 0 },
        { period: "Oct 22", dineIn: 0, delivery: 0, total: 0 },
        { period: "Oct 23", dineIn: 3, delivery: 0, total: 3 },
        { period: "Oct 24", dineIn: 4, delivery: 4, total: 8 },
        { period: "Oct 25", dineIn: 0, delivery: 0, total: 0 },
      ]);
    });

    await t.test("30-day charts share Monday calendar-week buckets", async () => {
      const [revenue, orders] = await Promise.all([
        getRevenueAnalytics(primary.restaurantId, "30d", NOW),
        getOrdersByType(primary.restaurantId, "30d", NOW),
      ]);

      assert.equal(revenue.totalRevenue, 1460);
      assert.equal(
        Math.round(revenue.data.reduce((sum, point) => sum + point.total, 0) * 100),
        146000
      );
      assert.equal(revenue.growth, null);
      assert.deepEqual(bucket(revenue.data), [
        { date: "2026-09-21", label: "Sep 21 - Sep 27", dineIn: 0, delivery: 0, total: 0 },
        { date: "2026-09-28", label: "Sep 28 - Oct 4", dineIn: 0, delivery: 0, total: 0 },
        { date: "2026-10-05", label: "Oct 5 - Oct 11", dineIn: 0, delivery: 0, total: 0 },
        { date: "2026-10-12", label: "Oct 12 - Oct 18", dineIn: 300, delivery: 0, total: 300 },
        { date: "2026-10-19", label: "Oct 19 - Oct 25", dineIn: 740, delivery: 420, total: 1160 },
      ]);

      // The Addis-Sunday and Addis-Monday payments must land in different
      // calendar weeks even though their UTC dates are both 2026-10-18.
      assert.deepEqual(orderBuckets(orders), [
        { period: "Sep 21 - Sep 27", dineIn: 0, delivery: 0, total: 0 },
        { period: "Sep 28 - Oct 4", dineIn: 0, delivery: 0, total: 0 },
        { period: "Oct 5 - Oct 11", dineIn: 0, delivery: 0, total: 0 },
        { period: "Oct 12 - Oct 18", dineIn: 4, delivery: 0, total: 4 },
        { period: "Oct 19 - Oct 25", dineIn: 7, delivery: 5, total: 12 },
      ]);
    });

    await t.test("30-day top dishes include item ties broken by dish id", async () => {
      const result = await getTopDishes(primary.restaurantId, "30d", 6, NOW);

      assert.deepEqual(result, [
        { label: "Shiro", quantity: 6 },
        { label: "Doro Wat", quantity: 5 },
        { label: "Tibs", quantity: 5 },
      ]);
    });

    await t.test("lastMonth is the Addis September calendar month", async () => {
      const [revenue, dishesResult, orders] = await Promise.all([
        getRevenueAnalytics(lastMonth.restaurantId, "lastMonth", NOW),
        getTopDishes(lastMonth.restaurantId, "lastMonth", 6, NOW),
        getOrdersByType(lastMonth.restaurantId, "lastMonth", NOW),
      ]);

      assert.equal(revenue.totalRevenue, 100);
      assert.equal(revenue.growth, null);
      assert.equal(revenue.peakOrderingHour, "9PM - 10PM");
      assert.equal(revenue.data.length, 30);
      assert.equal(revenue.data.at(-1).date, "2026-09-30");
      assert.equal(revenue.data.at(-1).dineIn, 100);
      assert.equal(revenue.data.at(-1).total, 100);
      assert.deepEqual(dishesResult, [{ label: "Lentil Stew", quantity: 2 }]);

      assert.equal(orders.length, 30);
      assert.equal(orders.at(-1).period, "Sep 30");
      assert.equal(orders.at(-1).dineIn, 2);
      assert.equal(orders.at(-1).total, 2);
    });

    await t.test("rounds each transaction to cents before summing", async () => {
      const result = await getRevenueAnalytics(rounding.restaurantId, "7d", NOW);

      // 10.005 -> 10.01, 20.004 -> 20.00, 0.005 -> 0.01. Summing the raw
      // floats first would round 30.014 down to 30.01 instead.
      assert.equal(result.totalRevenue, 30.02);
      assert.equal(
        Math.round(result.data.reduce((sum, point) => sum + point.total, 0) * 100),
        3002
      );

      const oct24 = result.data.find((point) => point.date === "2026-10-24");
      assert.deepEqual(oct24, {
        date: "2026-10-24",
        label: "Oct 24",
        dineIn: 10.02,
        delivery: 20,
        total: 30.02,
      });
    });

    await t.test("an empty restaurant returns zeroed panels, not an error", async () => {
      const emptyRestaurantId = 999_999_999;

      const [revenue, dishesResult, orders] = await Promise.all([
        getRevenueAnalytics(emptyRestaurantId, "7d", NOW),
        getTopDishes(emptyRestaurantId, "7d", 6, NOW),
        getOrdersByType(emptyRestaurantId, "7d", NOW),
      ]);

      assert.equal(revenue.totalRevenue, 0);
      assert.equal(revenue.growth, 0);
      assert.equal(revenue.peakOrderingHour, "N/A");
      assert.ok(revenue.data.every((point) => point.total === 0));
      assert.deepEqual(dishesResult, []);
      assert.equal(orders.length, 7);
      assert.ok(orders.every((point) => point.total === 0));
    });
  }
);
