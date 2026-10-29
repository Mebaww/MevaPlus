import type { InventoryUnit } from "@/types/inventory";

/**
 * Convert a quantity between two units of the same type.
 *
 * Units are expressed relative to a base unit (`isBaseUnit`). A non-base unit
 * carries a `conversionFactor` that maps it into the base unit.
 *
 * Returns the original quantity when the units are incompatible, and 0 when
 * the inputs are incomplete.
 */
export function convertUnit(
  quantity: number | string | null | undefined,
  fromUnitId: number | string | null | undefined,
  toUnitId: number | string | null | undefined,
  units: InventoryUnit[] | null | undefined
): number {
  const numericQuantity = Number(quantity);
  if (!numericQuantity || !fromUnitId || !toUnitId || !units?.length) {
    return 0;
  }

  const fromId = Number(fromUnitId);
  const toId = Number(toUnitId);
  const from = units.find((unit) => unit.id === fromId);
  const to = units.find((unit) => unit.id === toId);

  if (!from || !to) {
    return numericQuantity;
  }
  if (from.id === to.id) {
    return numericQuantity;
  }
  if (from.unitType !== to.unitType) {
    return numericQuantity;
  }

  let quantityInBase = numericQuantity;
  if (!from.isBaseUnit && from.conversionFactor) {
    quantityInBase = numericQuantity * from.conversionFactor;
  }

  if (!to.isBaseUnit && to.conversionFactor) {
    return quantityInBase / to.conversionFactor;
  }

  return quantityInBase;
}

/**
 * Convert between two unit records, returning `null` when the units are
 * missing or use different measurement types.
 *
 * Unlike `convertUnit`, this never silently falls back to the input quantity,
 * which makes it safe for stock writes where a wrong unit would corrupt data.
 */
export function convertBetweenUnits(
  quantity: number,
  fromUnit: InventoryUnit | null | undefined,
  toUnit: InventoryUnit | null | undefined
): number | null {
  if (!fromUnit || !toUnit) return null;
  if (fromUnit.id === toUnit.id) return quantity;
  if (fromUnit.unitType !== toUnit.unitType) return null;

  const converted = convertUnit(
    quantity,
    fromUnit.id,
    toUnit.id,
    [fromUnit, toUnit]
  );

  return Number.isFinite(converted) ? converted : null;
}

export function areUnitsCompatible(
  fromUnitId: number | string | null | undefined,
  toUnitId: number | string | null | undefined,
  units: InventoryUnit[] | null | undefined
): boolean {
  if (!fromUnitId || !toUnitId || !units?.length) return false;
  const from = units.find((unit) => unit.id === Number(fromUnitId));
  const to = units.find((unit) => unit.id === Number(toUnitId));
  return Boolean(from && to && from.unitType === to.unitType);
}
