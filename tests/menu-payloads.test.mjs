import test from "node:test";
import assert from "node:assert/strict";

import {
  parseAddOnPayload,
  parseModifierGroupPayload,
  readCategoryName,
} from "../src/lib/menu-payloads.ts";

function jsonRequest(body) {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("readCategoryName trims and accepts a valid name", async () => {
  const result = await readCategoryName(jsonRequest({ name: "  Desserts  " }));
  assert.deepEqual(result, { ok: true, data: "Desserts" });
});

test("readCategoryName rejects short names and malformed JSON", async () => {
  const short = await readCategoryName(jsonRequest({ name: "A" }));
  assert.equal(short.ok, false);
  if (!short.ok) assert.match(short.error, /2-100/);

  const malformed = await readCategoryName(
    new Request("http://localhost/api/test", {
      method: "POST",
      body: "{",
    })
  );
  assert.equal(malformed.ok, false);
});

test("parseAddOnPayload requires a name and defaults a missing price to zero", () => {
  const missingName = parseAddOnPayload({ price: 5 });
  assert.equal(missingName.ok, false);

  const noPrice = parseAddOnPayload({ name: "Cheese" });
  assert.deepEqual(noPrice, { ok: true, data: { name: "Cheese", price: 0 } });

  const valid = parseAddOnPayload({ name: " Cheese ", price: "12.50" });
  assert.deepEqual(valid, { ok: true, data: { name: "Cheese", price: 12.5 } });

  const partial = parseAddOnPayload({}, { partial: true });
  assert.deepEqual(partial, { ok: true, data: {} });
});

test("parseAddOnPayload rejects negative and over-precise prices", () => {
  const negative = parseAddOnPayload({ name: "Cheese", price: -1 });
  assert.equal(negative.ok, false);

  const precise = parseAddOnPayload({ name: "Cheese", price: 1.234 });
  assert.equal(precise.ok, false);
});

test("parseModifierGroupPayload validates selection bounds", () => {
  const inverted = parseModifierGroupPayload({
    name: "Sides",
    minSelect: 3,
    maxSelect: 1,
  });
  assert.equal(inverted.ok, false);

  const tooMany = parseModifierGroupPayload({
    name: "Sides",
    options: Array.from({ length: 51 }, (_, index) => ({
      name: `Option ${index}`,
      price: 0,
    })),
  });
  assert.equal(tooMany.ok, false);
});

test("parseModifierGroupPayload normalizes options and prices", () => {
  const result = parseModifierGroupPayload({
    name: "  Sides ",
    minSelect: 1,
    maxSelect: 2,
    required: true,
    options: [
      { name: " Fries ", price: "12.50" },
      { id: "7", name: "Salad", price: 0 },
    ],
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.deepEqual(result.group, {
    name: "Sides",
    minSelect: 1,
    maxSelect: 2,
    required: true,
  });
  assert.deepEqual(result.options, [
    { id: null, name: "Fries", price: 12.5 },
    { id: 7, name: "Salad", price: 0 },
  ]);
});

test("parseModifierGroupPayload rejects unnamed options", () => {
  const result = parseModifierGroupPayload({
    name: "Sides",
    options: [{ name: "   ", price: 1 }],
  });
  assert.equal(result.ok, false);
});
