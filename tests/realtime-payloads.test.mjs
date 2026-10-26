import test from "node:test";
import assert from "node:assert/strict";

import {
  toRealtimeOrder,
  toRealtimeVisit,
} from "../src/lib/realtime-payloads.ts";

function sourceOrder() {
  return {
    id: 1,
    createdAt: new Date("2026-01-02T03:04:05.000Z"),
    status: "ordered",
    type: "dine_in",
    guests: 2,
    userId: 3,
    restaurantId: 10,
    total: 25.5,
    visitId: 4,
    tableId: 5,
    table: {
      id: 5,
      name: "Table 1",
      status: "on_dine",
      seats: 4,
      sectionId: 2,
    },
    user: {
      id: 3,
      name: "Waiter",
      role: "waiter",
      personalPhone: "+251900000000",
      email: "waiter@example.com",
    },
    offlineId: "should-not-leak",
    items: [
      {
        id: 6,
        dishId: 7,
        name: "Burger",
        quantity: 1,
        basePrice: 20,
        addOnsTotal: 5.5,
        totalPrice: 25.5,
        note: null,
        isVoided: false,
        dish: { id: 7, name: "Burger", description: "secret recipe" },
        addOns: [
          { id: 8, addOnId: 9, name: "Cheese", quantity: 1, price: 5.5 },
        ],
        modifierSelections: [
          {
            id: 10,
            modifierOptionId: 11,
            modifierGroupId: 12,
            quantity: 1,
            modifierOption: { id: 11, name: "Large", price: 0 },
          },
        ],
      },
      {
        id: 13,
        dishId: 14,
        name: "Voided item",
        quantity: 1,
        basePrice: 5,
        addOnsTotal: 0,
        totalPrice: 5,
        note: null,
        isVoided: true,
        addOns: [],
        modifierSelections: [],
      },
    ],
  };
}

test("projects an order down to its wire shape", () => {
  const projected = toRealtimeOrder(sourceOrder());

  assert.equal(projected.createdAt, "2026-01-02T03:04:05.000Z");
  assert.equal("offlineId" in projected, false);
  assert.equal("seats" in projected.table, false);
  assert.equal("sectionId" in projected.table, false);
  assert.equal("personalPhone" in projected.user, false);
  assert.equal("email" in projected.user, false);
  assert.equal(projected.items.length, 1, "voided lines are dropped");
  assert.deepEqual(projected.items[0].dish, { id: 7, name: "Burger" });
  assert.deepEqual(projected.items[0].addOns, [
    { id: 8, addOnId: 9, name: "Cheese", quantity: 1, price: 5.5 },
  ]);
  assert.deepEqual(projected.items[0].modifierSelections, [
    {
      id: 10,
      modifierOptionId: 11,
      modifierGroupId: 12,
      quantity: 1,
      modifierOption: { id: 11, name: "Large", price: 0 },
    },
  ]);
});

test("projects a visit without its order graph", () => {
  const projected = toRealtimeVisit({
    id: 4,
    status: "paid",
    type: "dine_in",
    restaurantId: 10,
    tableId: 5,
    table: { id: 5, name: "Table 1", status: "on_dine", seats: 4 },
    startedAt: new Date("2026-01-02T03:00:00.000Z"),
    paidAt: new Date("2026-01-02T03:10:00.000Z"),
    endedAt: null,
    orders: [{ id: 1 }],
  });

  assert.equal(projected.startedAt, "2026-01-02T03:00:00.000Z");
  assert.equal(projected.paidAt, "2026-01-02T03:10:00.000Z");
  assert.equal(projected.endedAt, null);
  assert.equal("orders" in projected, false);
  assert.equal("seats" in projected.table, false);
  assert.equal(projected.status, "paid");
});
