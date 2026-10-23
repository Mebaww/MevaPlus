"use client";

import { useState, useRef, useEffect } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { useCartStore } from "@/lib/store/cart";
import { useRouter } from "next/navigation";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { v4 as uuidv4 } from "uuid";
import { calculateCartItemTotals } from "@/lib/cart-totals";
import type {
  CartItem,
  CartTable,
  OrderPlacementItem,
  OrderPlacementPayload,
  SocketLike,
} from "@/types/cart";

export type OrderPlacementUser = {
  id?: string;
  role?: string;
  name?: string | null;
} | null | undefined;

export const useOrderPlacement = (
  restaurantId: number | null | undefined,
  user: OrderPlacementUser,
  selectedTable: CartTable | null | undefined,
  isDelivery: boolean,
  socket: SocketLike,
  isConnected: boolean
) => {
  const [loading, setIsLoading] = useState<boolean>(false);
  const isPlacingRef = useRef<boolean>(false);
  const lastSubmitTimeRef = useRef<number>(0);
  const activeOfflineIdRef = useRef<string | null>(null);
  const clearCart = useCartStore((state) => state.clearCart);
  const cart = useCartStore((state) => state.cart);
  const router = useRouter();
  const { addOfflineOrder } = useOfflineCartStore();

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
          ...(isDelivery ? {} : { note: note || "" }),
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

    try {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        // Send the offlineId with the online request for idempotency
        const response = await axios.post("/api/order/create", {
          ...orderPayload,
          offlineId,
        });
        const data = unwrapApiData<{ order: unknown }>(response.data);
        toast.success("Order placed successfully!", { duration: 2000 });
        if (isConnected && socket && restaurantId) {
          socket.emit("order-placed", { order: data.order, room: restaurantId });
        }
        activeOfflineIdRef.current = null;
        clearCart();
        router.push("/waiter");
      } else {
        const allowedOfflineRoles = ["waiter", "cashier", "owner", "manager"];
        if (user?.role && allowedOfflineRoles.includes(user.role)) {
          await addOfflineOrder({ ...orderPayload, offlineId }, user.role);
          toast.success(
            "You are offline. Order queued and will sync automatically when back online.",
            { duration: 3000 }
          );
          activeOfflineIdRef.current = null;
          clearCart();
          router.push("/waiter");
        } else {
          toast.error("You are not authorized to place offline orders.");
        }
      }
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
