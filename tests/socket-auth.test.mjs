import test from "node:test";
import assert from "node:assert/strict";
import {
  getInternalBroadcastKey,
  getSocketSecretInfo,
  signSocketToken,
  verifySocketToken,
} from "../src/lib/socket-token.ts";

/** Runs `fn` with temporary env vars and restores the previous values. */
function withEnv(overrides, fn) {
  const previous = new Map();
  for (const [key, value] of Object.entries(overrides)) {
    previous.set(key, process.env[key]);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  try {
    return fn();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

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

test("requires an explicit SOCKET_SECRET and never falls back to NEXTAUTH_SECRET", () => {
  withEnv(
    { SOCKET_SECRET: undefined, NEXTAUTH_SECRET: "n".repeat(64) },
    () => {
      const info = getSocketSecretInfo();
      assert.equal(info.ready, false);
      assert.equal(info.source, null);
      assert.equal(info.problem?.code, "missing");
      assert.equal(info.fingerprint, null);

      assert.throws(
        () => signSocketToken({ userId: "u1", restaurantId: 1 }),
        /SOCKET_SECRET is not set/
      );
    }
  );
});

test("rejects a too-short SOCKET_SECRET instead of using a fallback", () => {
  withEnv(
    { SOCKET_SECRET: "short", NEXTAUTH_SECRET: "n".repeat(64) },
    () => {
      const info = getSocketSecretInfo();
      assert.equal(info.ready, false);
      assert.equal(info.problem?.code, "too-short");
      assert.match(info.problem?.message ?? "", /only 5 characters/);
    }
  );
});

test("reports the fingerprint of the configured secret", () => {
  withEnv({ SOCKET_SECRET: "s".repeat(64) }, () => {
    const info = getSocketSecretInfo();
    assert.equal(info.ready, true);
    assert.equal(info.source, "SOCKET_SECRET");
    assert.equal(info.length, 64);
    assert.match(info.fingerprint, /^sha256:[0-9a-f]{16}$/);
  });
});

test("fails closed when INTERNAL_BROADCAST_KEY is present but too short", () => {
  withEnv(
    { SOCKET_SECRET: "s".repeat(64), INTERNAL_BROADCAST_KEY: "short" },
    () => {
      assert.equal(getInternalBroadcastKey(), null);
    }
  );
});
