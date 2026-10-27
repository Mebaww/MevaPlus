import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../src/lib/api-client.ts";
import {
  backoffFor,
  buildOperation,
  hasStaleLease,
  isAlreadyApplied,
  isDue,
  isLeaseActive,
  isPermanentFailure,
  MAX_BACKOFF_MS,
  reclaimStaleLeases,
  SYNC_LEASE_MS,
} from "../src/lib/offline-sync-policy.ts";

const NOW = Date.parse("2026-10-27T10:00:00.000Z");

function makeOrder(overrides = {}) {
  return {
    offlineId: "11111111-1111-4111-8111-111111111111",
    type: "dine_in",
    tableId: 3,
    restaurantId: 1,
    guests: 1,
    total: 100,
    items: [
      {
        dishId: 7,
        name: "Tibs",
        quantity: 1,
        basePrice: 100,
        addOnsTotal: 0,
        modifiersTotal: 0,
        totalPrice: 100,
        addOns: [],
        modifiers: [],
      },
    ],
    pendingSync: true,
    createdAt: "2026-10-27T09:00:00.000Z",
    status: "pending",
    syncAttempts: 0,
    lastError: null,
    syncing: false,
    syncingSince: null,
    actionType: "create",
    ...overrides,
  };
}

test("an in-progress lease blocks a second sync attempt", () => {
  const order = makeOrder({ syncing: true, syncingSince: NOW - 1_000 });

  assert.equal(isLeaseActive(order, NOW), true);
  assert.equal(hasStaleLease([order], NOW), false);
});

test("a lease left by a closed tab expires and is reclaimed", () => {
  const stale = makeOrder({ syncing: true, syncingSince: NOW - SYNC_LEASE_MS - 1 });
  const fresh = makeOrder({
    offlineId: "22222222-2222-4222-8222-222222222222",
    syncing: true,
    syncingSince: NOW - 1_000,
  });

  assert.equal(isLeaseActive(stale, NOW), false);
  assert.equal(hasStaleLease([stale], NOW), true);

  const [reclaimedStale, untouchedFresh] = reclaimStaleLeases([stale, fresh], NOW);
  assert.equal(reclaimedStale.syncing, false);
  assert.equal(reclaimedStale.syncingSince, null);
  assert.equal(untouchedFresh.syncing, true);
});

test("backoff windows are respected before retrying", () => {
  assert.equal(isDue(makeOrder({ nextRetryAt: null }), NOW), true);
  assert.equal(
    isDue(makeOrder({ nextRetryAt: new Date(NOW + 5_000).toISOString() }), NOW),
    false
  );
  assert.equal(
    isDue(makeOrder({ nextRetryAt: new Date(NOW - 5_000).toISOString() }), NOW),
    true
  );
  assert.equal(isDue(makeOrder({ nextRetryAt: "not-a-date" }), NOW), true);
});

test("backoff grows exponentially, stays jittered, and is capped", () => {
  const noJitter = () => 0.5; // multiplier lands on 1.0
  assert.equal(backoffFor(1, noJitter), 2_000);
  assert.equal(backoffFor(2, noJitter), 4_000);
  assert.equal(backoffFor(3, noJitter), 8_000);
  assert.equal(backoffFor(20, noJitter), MAX_BACKOFF_MS);

  const low = backoffFor(4, () => 0);
  const high = backoffFor(4, () => 1);
  assert.ok(low < 16_000 && high > 16_000);
  assert.ok(high <= Math.round(MAX_BACKOFF_MS * 1.25));
});

test("only payload-rejecting 4xx responses are permanent", () => {
  const error = (status) => new ApiError("failed", { status });

  assert.equal(isPermanentFailure(error(400)), true);
  assert.equal(isPermanentFailure(error(422)), true);
  assert.equal(isPermanentFailure(error(401)), false);
  assert.equal(isPermanentFailure(error(403)), false);
  assert.equal(isPermanentFailure(error(409)), false);
  assert.equal(isPermanentFailure(error(429)), false);
  assert.equal(isPermanentFailure(error(500)), false);
  assert.equal(isPermanentFailure(new Error("network down")), false);
});

test("replayed status changes count as applied instead of failing", () => {
  const error = (status, msg = "already cancelled") => new ApiError(msg, { status });

  assert.equal(isAlreadyApplied(error(400, "already cancelled")), true);
  assert.equal(isAlreadyApplied(error(400, "Visit must be marked as paid")), false);
  assert.equal(isAlreadyApplied(error(404)), true);
  assert.equal(isAlreadyApplied(error(409)), true);
  assert.equal(isAlreadyApplied(error(401)), false);
  assert.equal(isAlreadyApplied(error(429)), false);
  assert.equal(isAlreadyApplied(error(503)), false);
  assert.equal(isAlreadyApplied(new Error("offline")), false);
});

test("a queued status change never shadows an order that was never created", () => {
  const operation = buildOperation(
    makeOrder({ actionType: "status-update", status: "preparing" })
  );

  assert.equal(operation.method, "post");
  assert.equal(operation.url, "/api/order/create");
  assert.equal(operation.body.offlineId, "11111111-1111-4111-8111-111111111111");
  // Presentation data is stripped from the wire payload.
  assert.deepEqual(operation.body.items, [{ dishId: 7, quantity: 1 }]);
});

test("created orders are replayed with their idempotency key", () => {
  const operation = buildOperation(makeOrder());
  assert.equal(operation.url, "/api/order/create");
  assert.equal(operation.body.offlineId, "11111111-1111-4111-8111-111111111111");
});

test("status updates map to the right endpoint", () => {
  const withStatus = (status) =>
    buildOperation(
      makeOrder({ actionType: "status-update", id: 42, status })
    );

  assert.deepEqual(withStatus("completed"), {
    method: "post",
    url: "/api/order/complete",
    body: { orderId: 42 },
  });
  assert.deepEqual(withStatus("canceled"), {
    method: "post",
    url: "/api/order/cancel",
    body: { orderId: 42 },
  });
  assert.deepEqual(withStatus("ready"), {
    method: "patch",
    url: "/api/kitchen/42",
    body: { status: "ready" },
  });
  assert.deepEqual(withStatus("served"), {
    method: "patch",
    url: "/api/order/serve/42",
    body: {},
  });
  assert.equal(withStatus("unknown-state"), null);
});
