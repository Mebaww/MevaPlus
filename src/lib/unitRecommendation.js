
export function suggestDisplayUnit(baseUnit, avgQuantity) {
  if (!baseUnit || !baseUnit.unitType) return baseUnit;

  if (baseUnit.unitType === "WEIGHT") {
    if (avgQuantity < 0.01) return "g"; // grams
    if (avgQuantity >= 10) return "kg"; // kilograms
  }

  if (baseUnit.unitType === "VOLUME") {
    if (avgQuantity < 0.05) return "ml";
    if (avgQuantity >= 1) return "L";
  }

  if (baseUnit.unitType === "COUNT") {
    if (avgQuantity >= 12) return "dz";
    return "pc";
  }

  return baseUnit.symbol;
}
