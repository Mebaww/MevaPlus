import type { InventoryUnit } from "@/types/inventory";

/**
 * Suggest a human-friendly unit symbol for a base unit given a typical
 * quantity. Used by the inventory tables to show "1.5 kg" instead of
 * "1500 kg" style values.
 */
export function suggestDisplayUnit(
  baseUnit: InventoryUnit | null | undefined,
  averageQuantity: number
): string | undefined {
  if (!baseUnit || !baseUnit.unitType) return baseUnit?.symbol;

  const quantity = Number.isFinite(averageQuantity) ? averageQuantity : 0;

  if (baseUnit.unitType === "WEIGHT") {
    if (quantity < 0.01) return "g";
    if (quantity >= 10) return "kg";
  }

  if (baseUnit.unitType === "VOLUME") {
    if (quantity < 0.05) return "ml";
    if (quantity >= 1) return "L";
  }

  if (baseUnit.unitType === "COUNT") {
    if (quantity >= 12) return "dz";
    return "pc";
  }

  return baseUnit.symbol;
}
