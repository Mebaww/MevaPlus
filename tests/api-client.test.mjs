import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiError,
  getApiErrorMessage,
  unwrapApiData,
} from "../src/lib/api-client.ts";

test("unwraps a successful API envelope", () => {
  const data = unwrapApiData({ success: true, data: { id: 7 } });
  assert.deepEqual(data, { id: 7 });
});

test("throws a typed ApiError for a failed envelope", () => {
  assert.throws(
    () =>
      unwrapApiData({
        success: false,
        error: "Order not found",
        details: { orderId: 3 },
      }),
    (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.message, "Order not found");
      assert.deepEqual(error.details, { orderId: 3 });
      return true;
    }
  );
});

test("passes through responses without an envelope", () => {
  assert.deepEqual(unwrapApiData([1, 2, 3]), [1, 2, 3]);
  assert.equal(unwrapApiData(null), null);
});

test("normalizes envelope, axios, and generic errors to a message", () => {
  assert.equal(
    getApiErrorMessage(new ApiError("Already paid")),
    "Already paid"
  );
  assert.equal(
    getApiErrorMessage({ response: { data: { error: "Forbidden" } } }),
    "Forbidden"
  );
  assert.equal(getApiErrorMessage(new Error("Network down")), "Network down");
  assert.equal(getApiErrorMessage(null, "Fallback"), "Fallback");
});
