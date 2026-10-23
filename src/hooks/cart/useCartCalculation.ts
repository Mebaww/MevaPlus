import { useMemo } from "react";
import { calculateCartTotal } from "@/lib/cart-totals";
import type { CartItem } from "@/types/cart";

export const useCartCalculations = (items: CartItem[] = []) => {
  const total = useMemo(() => calculateCartTotal(items), [items]);
  return { total };
};

export default useCartCalculations;
