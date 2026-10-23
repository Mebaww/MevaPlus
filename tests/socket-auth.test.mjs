import test from "node:test";
import assert from "node:assert/strict";
import { signSocketToken, verifySocketToken } from "../src/lib/socket-token.ts";

test("signs and verifies a valid socket token", () => {
  const secret = "test-secret-key-123";
  const payload = {
    userId: "user_abc",
    restaurantId: 5,
    role: "waiter",
  };

  const token = signSocketToken(payload, secret);
  assert.ok(typeof token === "string");
  assert.ok(token.includes("."));

  const verified = verifySocketToken(token, secret);
  assert.ok(verified !== null);
  assert.equal(verified.userId, "user_abc");
  assert.equal(verified.restaurantId, 5);
  assert.equal(verified.role, "waiter");
  assert.ok(verified.exp > Date.now());
});

test("rejects token signed with a different secret", () => {
  const secret1 = "secret-one";
  const secret2 = "secret-two";
  const token = signSocketToken({ userId: "u1", restaurantId: 2 }, secret1);

  const verified = verifySocketToken(token, secret2);
  assert.equal(verified, null);
});

test("rejects tampered token payload", () => {
  const secret = "test-secret";
  const token = signSocketToken({ userId: "u1", restaurantId: 2 }, secret);
  const [encoded, sig] = token.split(".");

  // Attempt to tamper payload from restaurant 2 to restaurant 99
  const tamperedPayload = Buffer.from(
    JSON.stringify({ userId: "u1", restaurantId: 99, exp: Date.now() + 10000 })
  ).toString("base64url");
  const tamperedToken = `${tamperedPayload}.${sig}`;

  const verified = verifySocketToken(tamperedToken, secret);
  assert.equal(verified, null);
});

test("rejects expired token", () => {
  const secret = "test-secret";
  const token = signSocketToken(
    { userId: "u1", restaurantId: 2, exp: Date.now() - 5000 },
    secret
  );

  const verified = verifySocketToken(token, secret);
  assert.equal(verified, null);
});
