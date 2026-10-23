import test from "node:test";
import assert from "node:assert/strict";
import {
  formatMoney,
  centsToDecimalString,
  fromCents,
  hasAtMostTwoDecimals,
  moneyEquals,
  multiplyCents,
  roundMoney,
  sumMoney,
  toCents,
} from "../src/lib/money.ts";

test("rounds monetary values to two decimals", () => {
  assert.equal(roundMoney(10.005), 10.01);
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(99.999), 100);
  assert.equal(roundMoney(-1.005), -1.01);
});

test("converts currency values to exact integer cents", () => {
  assert.equal(toCents(0), 0);
  assert.equal(toCents(0.1), 10);
  assert.equal(toCents("10.005"), 1001);
  assert.equal(toCents("19.99"), 1999);
  assert.equal(toCents(-0.005), -1);
  assert.equal(toCents(Number.MAX_SAFE_INTEGER), null);
  assert.equal(toCents("1e3"), null);
  assert.equal(toCents("12.3.4"), null);
  assert.equal(toCents(""), null);
  assert.equal(toCents(Number.NaN), null);
});

test("formats cents without floating point artefacts", () => {
  assert.equal(centsToDecimalString(0), "0.00");
  assert.equal(centsToDecimalString(5), "0.05");
  assert.equal(centsToDecimalString(100), "1.00");
  assert.equal(centsToDecimalString(-105), "-1.05");
  assert.equal(fromCents(1999), 19.99);
});

test("sums monetary values without float drift", () => {
  assert.equal(sumMoney([0.1, 0.2, 0.3]), 0.6);
  assert.equal(sumMoney([19.99, 0.01]), 20);
  assert.equal(sumMoney([null, undefined, "2.50"]), 2.5);
});

test("multiplies money using integer cents", () => {
  assert.equal(multiplyCents(0.1, 3), 30);
  assert.equal(multiplyCents("19.99", 3), 5997);
  assert.equal(multiplyCents(10, -1), null);
  assert.equal(multiplyCents(10, 1.5), null);
  assert.equal(multiplyCents(Number.MAX_SAFE_INTEGER, 2), null);
});

test("compares money exactly and validates decimal precision", () => {
  assert.equal(moneyEquals(0.1 + 0.2, 0.3), true);
  assert.equal(moneyEquals(10.01, "10.01"), true);
  assert.equal(moneyEquals(10.01, 10.02), false);
  assert.equal(moneyEquals(1.001, 1), true);
  assert.equal(hasAtMostTwoDecimals(10.1), true);
  assert.equal(hasAtMostTwoDecimals("10.10"), true);
  assert.equal(hasAtMostTwoDecimals(10.001), false);
  assert.equal(hasAtMostTwoDecimals("abc"), false);
});

test("formats currency values cleanly with exact two decimals", () => {
  assert.equal(formatMoney(0), "ETB 0.00");
  assert.equal(formatMoney(1234.5), "ETB 1,234.50");
  assert.equal(formatMoney("99.9"), "ETB 99.90");
  assert.equal(formatMoney(null), "ETB 0.00");
  assert.equal(formatMoney(undefined), "ETB 0.00");
  assert.equal(formatMoney(2500000), "ETB 2,500,000.00");
});

