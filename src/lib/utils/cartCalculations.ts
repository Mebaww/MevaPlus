// lib/utils/cartCalculations.ts
export const calculateItemTotal = (item) => {
  const base = item.price * item.quantity;
  const addons = (item.directAddOns || []).reduce(
    (sum, a) => sum + a.price * (a.quantity || 0),
    0
  );
  const modifiers = (item.modifierGroups || []).reduce(
    (sum, g) =>
      sum +
      (g.selectedOptions || []).reduce(
        (s, o) => s + o.price * (o.quantity || 0),
        0
      ),
    0
  );
  return { base, addons, modifiers, total: base + addons + modifiers };
};
