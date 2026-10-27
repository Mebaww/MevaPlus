"use client";

import { useState, useRef, useEffect } from "react";
import toast from "react-hot-toast";
import { useCartStore } from "@/lib/store/cart";
import { useRouter } from "next/navigation";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import { getApiErrorMessage } from "@/lib/api-client";
import { v4 as uuidv4 } from "uuid";
import { calculateCartItemTotals } from "@/lib/cart-totals";
import type {
  CartItem,
  CartTable,
  OrderPlacementItem,
  OrderPlacementPayload,
} from "@/types/cart";

type OrderPlacementUser = {
  id?: string;
  role?: string;
  name?: string | null;
} | null | undefined;

const useOrderPlacement = (
  restaurantId: number | null | undefined,
  user: OrderPlacementUser,
  selectedTable: CartTable | null | undefined,
  isDelivery: boolean
) => {
  const [loading, setIsLoading] = useState<boolean>(false);
  const isPlacingRef = useRef<boolean>(false);
  const lastSubmitTimeRef = useRef<number>(0);
  const activeOfflineIdRef = useRef<string | null>(null);
  const clearCart = useCartStore((state) => state.clearCart);
  const cart = useCartStore((state) => state.cart);
  const router = useRouter();
  const addOfflineOrder = useOfflineCartStore((state) => state.addOfflineOrder);
  const syncSingleOrder = useOfflineCartStore((state) => state.syncSingleOrder);
  const removeOrder = useOfflineCartStore((state) => state.removeOrder);

  // Reset idempotency ID whenever the cart items change
  useEffect(() => {
    activeOfflineIdRef.current = null;
  }, [cart]);

  const placeOrder = async (items: CartItem[], total: number): Promise<void> => {
    const now = Date.now();
    if (isPlacingRef.current || now - lastSubmitTimeRef.current < 1000) {
      return;
    }
    if (!items || items.length === 0) {
      return;
    }

    isPlacingRef.current = true;
    lastSubmitTimeRef.current = now;
    setIsLoading(true);

    const orderItems: OrderPlacementItem[] = items.map(
      ({ dishId, id, name, quantity, price, note, AddOns, modifierGroups }) => {
        const { basePrice, addOnsTotal, modifiersTotal, totalPrice } =
          calculateCartItemTotals({ price, quantity, AddOns, modifierGroups });

        const effectiveDishId = dishId ?? id ?? 0;

        return {
          dishId: effectiveDishId,
          name,
          quantity,
          basePrice,
          addOnsTotal,
          modifiersTotal,
          totalPrice,
          note: note || "",
          addOns: (AddOns || [])
            .filter((a) => a.quantity > 0)
            .map((addon) => ({
              addOnId: addon.id,
              name: addon.name,
              quantity: addon.quantity,
              price: addon.price,
            })),
          modifiers: (modifierGroups || []).map((group) => ({
            groupId: group.id,
            groupName: group.name,
            options: (group.selectedOptions || [])
              .filter((opt) => (opt.quantity ?? 0) > 0)
              .map((opt) => ({
                modifierOptionId: opt.id,
                name: opt.name,
                quantity: opt.quantity ?? 1,
                price: opt.price,
              })),
          })),
        };
      }
    );

    if (!activeOfflineIdRef.current) {
      activeOfflineIdRef.current = uuidv4();
    }
    const offlineId = activeOfflineIdRef.current;

    const orderPayload: OrderPlacementPayload = {
      type: isDelivery ? "delivery" : "dine_in",
      tableId: isDelivery ? null : selectedTable?.id,
      restaurantId: restaurantId ?? null,
      guests: 1,
      userId: user?.id,
      total,
      items: orderItems,
    };

    const finishSuccess = () => {
      activeOfflineIdRef.current = null;
      clearCart();
      router.push("/waiter");
    };

    try {
      // Persist first, send second. If the tab dies or the response is lost
      // mid-request, the queued entry keeps the same offlineId and the server
      // replays it idempotently instead of creating a second order.
      const queued = await addOfflineOrder(
        { ...orderPayload, offlineId },
        user?.role
      );

      const isOnline =
        typeof navigator === "undefined" ? true : navigator.onLine;

      if (!isOnline) {
        toast.success(
          "You are offline. Order queued and will sync automatically when back online.",
          { duration: 3000 }
        );
        finishSuccess();
        return;
      }

      const outcome = await syncSingleOrder(queued);

      if (outcome.status === "synced") {
        toast.success("Order placed successfully!", { duration: 2000 });
        finishSuccess();
        return;
      }

      if (outcome.status === "retry") {
        toast.success(
          "Order saved. It will sync automatically once the connection is back.",
          { duration: 3000 }
        );
        finishSuccess();
        return;
      }

      // The server rejected the payload itself. Drop the entry so it is not
      // retried forever, and keep the cart so the order can be corrected.
      await removeOrder(offlineId);
      activeOfflineIdRef.current = null;
      toast.error(outcome.error);
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "An error occurred while placing the order.")
      );
      console.error(error);
    } finally {
      isPlacingRef.current = false;
      setIsLoading(false);
    }
  };

  return { placeOrder, loading };
};

export default useOrderPlacement;
