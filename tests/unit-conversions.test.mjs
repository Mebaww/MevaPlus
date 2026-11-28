import test from "node:test";
import assert from "node:assert/strict";
import {
  areUnitsCompatible,
  convertBetweenUnits,
  convertUnit,
} from "../src/lib/unitConversions.ts";

const units = [
  {
    id: 1,
    name: "Kilogram",
    symbol: "kg",
    unitType: "WEIGHT",
    isBaseUnit: true,
    conversionFactor: null,
  },
  {
    id: 2,
    name: "Gram",
    symbol: "g",
    unitType: "WEIGHT",
    isBaseUnit: false,
    conversionFactor: 0.001,
  },
  {
    id: 3,
    name: "Litre",
    symbol: "L",
    unitType: "VOLUME",
    isBaseUnit: true,
    conversionFactor: null,
  },
];

test("converts a smaller unit into its base unit", () => {
  assert.equal(convertUnit(1500, 2, 1, units), 1.5);
  assert.equal(convertBetweenUnits(1500, units[1], units[0]), 1.5);
});

test("converts a base unit into a smaller unit", () => {
  assert.equal(convertUnit(1.5, 1, 2, units), 1500);
  assert.equal(convertBetweenUnits(1.5, units[0], units[1]), 1500);
});

test("keeps the quantity when both units are the same", () => {
  assert.equal(convertBetweenUnits(42, units[0], units[0]), 42);
});

test("returns null instead of silently mixing incompatible unit types", () => {
  assert.equal(convertBetweenUnits(2, units[0], units[2]), null);
  assert.equal(areUnitsCompatible(1, 3, units), false);
});

test("reports compatibility only for units of the same type", () => {
  assert.equal(areUnitsCompatible(1, 2, units), true);
});

test("returns zero when conversion inputs are incomplete", () => {
  assert.equal(convertUnit(0, 1, 2, units), 0);
  assert.equal(convertUnit(5, null, 2, units), 0);
  assert.equal(convertUnit(5, 1, 2, null), 0);
});
