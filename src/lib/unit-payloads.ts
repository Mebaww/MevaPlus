import type { UnitType } from "@prisma/client";

export const UNIT_TYPES = new Set<UnitType>([
  "WEIGHT",
  "VOLUME",
  "COUNT",
  "LIQUID",
  "LENGTH",
]);

export function readUnitType(value: unknown): UnitType | null {
  if (typeof value !== "string") return null;
  return UNIT_TYPES.has(value as UnitType) ? (value as UnitType) : null;
}
