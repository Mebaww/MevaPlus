import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInviteLink,
  resolveInviteBaseUrl,
} from "../src/lib/invite.ts";

test("builds an invite link and strips trailing slashes", () => {
  assert.equal(
    buildInviteLink("https://app.example.com/", "abc-123"),
    "https://app.example.com/invite/register?token=abc-123"
  );
  assert.equal(
    buildInviteLink("http://localhost:3000", "a b"),
    "http://localhost:3000/invite/register?token=a%20b"
  );
});

test("prefers the configured app URL", () => {
  const headers = new Headers({ host: "internal:3000" });
  assert.equal(
    resolveInviteBaseUrl("http://internal:3000/api", headers, "https://app.example.com/"),
    "https://app.example.com"
  );
});

test("keeps local development links on http", () => {
  const headers = new Headers({ host: "localhost:3000" });
  assert.equal(
    resolveInviteBaseUrl("http://localhost:3000/api", headers),
    "http://localhost:3000"
  );
});

test("honours forwarded host and protocol behind a proxy", () => {
  const headers = new Headers({
    host: "internal:3000",
    "x-forwarded-host": "mevaplus.com",
    "x-forwarded-proto": "https, http",
  });
  assert.equal(
    resolveInviteBaseUrl("http://internal:3000/api", headers),
    "https://mevaplus.com"
  );
});
