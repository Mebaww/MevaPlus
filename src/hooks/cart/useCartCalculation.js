import { useMemo } from 'react';

const useCartCalculations = (items) => {
  const total = useMemo(() => {
    return items.reduce((sum, item) => {
      const basePrice = item.price * item.quantity;
      const addOnsTotal = (item.directAddOns || []).reduce(
        (acc, addon) => acc + addon.price * (addon.quantity || 0),
        0
      );
      const modifiersTotal = (item.modifierGroups || []).reduce(
        (groupSum, group) => {
          const optionsTotal = (group.selectedOptions || []).reduce(
            (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
            0
          );
          return groupSum + optionsTotal;
        },
        0
      );
      return sum + basePrice + addOnsTotal + modifiersTotal;
    }, 0);
  }, [items]); // Recalculate only when the items array changes

  return { total };
};

export default useCartCalculations;