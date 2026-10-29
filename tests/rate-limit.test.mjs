import test from "node:test";
import assert from "node:assert/strict";
import { rateLimit } from "../src/lib/rate-limit.ts";

test("allows requests up to the configured limit", () => {
  const key = `test-${Date.now()}-${Math.random()}`;
  for (let index = 0; index < 3; index += 1) {
    assert.equal(rateLimit(key, { max: 3, windowMs: 60_000 }).allowed, true);
  }
});

test("blocks requests over the limit", () => {
  const key = `test-${Date.now()}-${Math.random()}`;
  rateLimit(key, { max: 1, windowMs: 60_000 });
  const blocked = rateLimit(key, { max: 1, windowMs: 60_000 });
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
});
