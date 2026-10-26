import test from "node:test";
import assert from "node:assert/strict";

import { toCreateOrderRequest } from "../src/lib/order-request.ts";

test("maps a cart payload to the minimal order request", () => {
  const request = toCreateOrderRequest({
    type: "dine_in",
    tableId: "5",
    restaurantId: 9,
    userId: "user-1",
    total: 500,
    guests: 2,
    offlineId: "  offline-123  ",
    items: [
      {
        dishId: "12",
        name: "Burger",
        quantity: 2,
        basePrice: 100,
        addOnsTotal: 25,
        modifiersTotal: 10,
        totalPrice: 235,
        note: "  no onions  ",
        addOns: [
          { addOnId: "3", name: "Cheese", quantity: 1, price: 25 },
          { addOnId: 0, name: "Broken", quantity: 1, price: 5 },
        ],
        modifiers: [
          {
            groupId: "7",
            groupName: "Size",
            options: [
              { modifierOptionId: "9", name: "Large", quantity: 1, price: 10 },
              { modifierOptionId: null, name: "Broken", quantity: 1, price: 4 },
            ],
          },
          {
            groupId: null,
            groupName: "Broken group",
            options: [{ modifierOptionId: 2, name: "X", quantity: 1, price: 1 }],
          },
        ],
      },
    ],
  });

  assert.deepEqual(request, {
    type: "dine_in",
    tableId: 5,
    guests: 2,
    offlineId: "offline-123",
    items: [
      {
        dishId: 12,
        quantity: 2,
        note: "no onions",
        addOns: [{ addOnId: 3, quantity: 1 }],
        modifiers: [
          { groupId: 7, options: [{ modifierOptionId: 9, quantity: 1 }] },
        ],
      },
    ],
  });
});

test("omits presentation-only fields from the wire payload", () => {
  const request = toCreateOrderRequest({
    type: "delivery",
    tableId: 5,
    restaurantId: 9,
    userId: "user-1",
    total: 500,
    items: [
      {
        dishId: 12,
        name: "Burger",
        quantity: 1,
        basePrice: 100,
        addOnsTotal: 0,
        modifiersTotal: 0,
        totalPrice: 100,
        note: "",
        addOns: [],
        modifiers: [],
      },
    ],
  });

  assert.equal("total" in request, false);
  assert.equal("restaurantId" in request, false);
  assert.equal("userId" in request, false);
  assert.equal("tableId" in request, false);
  assert.deepEqual(request.items, [{ dishId: 12, quantity: 1 }]);
});

test("drops items that cannot be identified and defaults missing quantities", () => {
  const request = toCreateOrderRequest({
    type: "dine_in",
    tableId: 1,
    items: [
      { dishId: null, name: "Nothing", quantity: 1 },
      {
        dishId: 4,
        name: "Tea",
        quantity: 0,
        basePrice: 10,
        addOnsTotal: 0,
        modifiersTotal: 0,
        totalPrice: 10,
        addOns: [],
        modifiers: [],
      },
    ],
  });

  assert.deepEqual(request.items, [{ dishId: 4, quantity: 1 }]);
});
