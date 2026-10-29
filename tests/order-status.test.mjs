import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionOrder,
  canCancelOrder,
  nextOrderStatuses,
} from "../src/lib/order-status.ts";

test("allows forward order transitions", () => {
  assert.equal(canTransitionOrder("ordered", "preparing"), true);
  assert.equal(canTransitionOrder("preparing", "ready"), true);
  assert.equal(canTransitionOrder("ready", "served"), true);
  assert.equal(canTransitionOrder("served", "completed"), true);
});

test("blocks skipped and terminal transitions", () => {
  assert.equal(canTransitionOrder("ordered", "served"), false);
  assert.equal(canTransitionOrder("completed", "ordered"), false);
  assert.equal(canTransitionOrder("cancelled", "preparing"), false);
});

test("only early order states can be cancelled", () => {
  assert.equal(canCancelOrder("ordered"), true);
  assert.equal(canCancelOrder("preparing"), true);
  assert.equal(canCancelOrder("ready"), false);
  assert.equal(canCancelOrder("served"), false);
  assert.equal(canCancelOrder("completed"), false);
});

test("exposes only valid next statuses", () => {
  assert.deepEqual(nextOrderStatuses("ordered"), ["preparing", "cancelled"]);
  assert.deepEqual(nextOrderStatuses("completed"), []);
});
