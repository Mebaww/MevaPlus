import test from "node:test";
import assert from "node:assert/strict";

import {
  BROADCAST_CLOCK_SKEW_MS,
  safeCompare,
  signBroadcastPayload,
  verifyBroadcastSignature,
} from "../src/lib/realtime-signature.ts";

const KEY = "test-broadcast-key";
const RAW_BODY = JSON.stringify({
  event: "order-placed",
  restaurantId: 10,
  payload: { order: { id: 1 } },
});

test("accepts a signature produced over the same timestamp and body", () => {
  const timestamp = String(Date.now());
  const signature = signBroadcastPayload(KEY, timestamp, RAW_BODY);

  assert.equal(
    verifyBroadcastSignature({ key: KEY, timestamp, rawBody: RAW_BODY, signature }),
    true
  );
});

test("rejects a body that was modified after signing", () => {
  const timestamp = String(Date.now());
  const signature = signBroadcastPayload(KEY, timestamp, RAW_BODY);
  const tamperedBody = RAW_BODY.replace('"restaurantId":10', '"restaurantId":99');

  assert.equal(
    verifyBroadcastSignature({
      key: KEY,
      timestamp,
      rawBody: tamperedBody,
      signature,
    }),
    false
  );
});

test("rejects a timestamp replayed outside the clock-skew window", () => {
  const now = Date.now();
  const timestamp = String(now - BROADCAST_CLOCK_SKEW_MS - 1);
  const signature = signBroadcastPayload(KEY, timestamp, RAW_BODY);

  assert.equal(
    verifyBroadcastSignature({
      key: KEY,
      timestamp,
      rawBody: RAW_BODY,
      signature,
      now,
    }),
    false
  );
});

test("rejects a timestamp too far in the future", () => {
  const now = Date.now();
  const timestamp = String(now + BROADCAST_CLOCK_SKEW_MS + 1);
  const signature = signBroadcastPayload(KEY, timestamp, RAW_BODY);

  assert.equal(
    verifyBroadcastSignature({
      key: KEY,
      timestamp,
      rawBody: RAW_BODY,
      signature,
      now,
    }),
    false
  );
});

test("rejects a signature produced with another key", () => {
  const timestamp = String(Date.now());
  const signature = signBroadcastPayload("another-key", timestamp, RAW_BODY);

  assert.equal(
    verifyBroadcastSignature({ key: KEY, timestamp, rawBody: RAW_BODY, signature }),
    false
  );
});

test("rejects a non-numeric timestamp and an empty signature", () => {
  assert.equal(
    verifyBroadcastSignature({
      key: KEY,
      timestamp: "not-a-number",
      rawBody: RAW_BODY,
      signature: "anything",
    }),
    false
  );

  assert.equal(
    verifyBroadcastSignature({
      key: KEY,
      timestamp: String(Date.now()),
      rawBody: RAW_BODY,
      signature: "",
    }),
    false
  );
});

test("safeCompare only matches identical strings", () => {
  assert.equal(safeCompare("same", "same"), true);
  assert.equal(safeCompare("same", "different"), false);
  assert.equal(safeCompare("same", ""), false);
  assert.equal(safeCompare(undefined, "same"), false);
  assert.equal(safeCompare("same", 5), false);
});
