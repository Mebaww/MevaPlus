import { fromCents, multiplyCents, toCents } from "@/lib/money";

type PricedOption = {
  price?: number | string | null;
  quantity?: number | null;
};

type CartItemLike = {
  price?: number | string | null;
  quantity?: number | null;
  AddOns?: PricedOption[] | null;
  modifierGroups?: Array<{
    selectedOptions?: PricedOption[] | null;
  }> | null;
};

function lineCents(item: PricedOption | CartItemLike, quantity = 1): number {
  return multiplyCents(item.price ?? 0, Math.max(0, Math.trunc(Number(quantity)))) ?? 0;
}

export function calculateCartItemTotals(item: CartItemLike) {
  const quantity = Math.max(0, Math.trunc(Number(item.quantity) || 0));
  const basePriceCents = lineCents(item, quantity);

  const addOnsTotalCents = (item.AddOns || []).reduce(
    (sum, addon) => sum + lineCents(addon, Number(addon.quantity) || 0),
    0
  );

  const modifiersTotalCents = (item.modifierGroups || []).reduce(
    (sum, group) =>
      sum +
      (group.selectedOptions || []).reduce(
        (optionSum, option) =>
          optionSum + lineCents(option, Number(option.quantity) || 0),
        0
      ),
    0
  );

  return {
    basePrice: fromCents(basePriceCents),
    addOnsTotal: fromCents(addOnsTotalCents),
    modifiersTotal: fromCents(modifiersTotalCents),
    totalPrice: fromCents(basePriceCents + addOnsTotalCents + modifiersTotalCents),
  };
}

export function calculateCartTotal(items: CartItemLike[]): number {
  let totalCents = 0;

  for (const item of items) {
    const quantity = Math.max(0, Math.trunc(Number(item.quantity) || 0));
    totalCents += lineCents(item, quantity);

    for (const addon of item.AddOns || []) {
      totalCents += lineCents(addon, Number(addon.quantity) || 0);
    }

    for (const group of item.modifierGroups || []) {
      for (const option of group.selectedOptions || []) {
        totalCents += lineCents(option, Number(option.quantity) || 0);
      }
    }
  }

  return fromCents(totalCents);
}
