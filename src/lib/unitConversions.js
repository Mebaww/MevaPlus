export function convertUnit(quantity, fromUnitId, toUnitId, units) {
  if (!quantity || !fromUnitId || !toUnitId) return 0;

  const from = units.find(u => u.id === fromUnitId);
  const to = units.find(u => u.id === toUnitId);
  if (!from || !to || from.unitType !== to.unitType) return quantity;

  let baseQuantity = quantity;
  if (!from.isBaseUnit && from.conversionFactor) baseQuantity = quantity * from.conversionFactor;

  if (!to.isBaseUnit && to.conversionFactor) return baseQuantity / to.conversionFactor;

  return baseQuantity;
}
