import { useMemo } from "react";
import { calculateCartTotal } from "@/lib/cart-totals";

const useCartCalculations = (items) => {
  const total = useMemo(() => calculateCartTotal(items), [items]);
  return { total };
};

export default useCartCalculations;
