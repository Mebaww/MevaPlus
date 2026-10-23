"use client";

import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useCartStore } from "@/lib/store/cart";
import { useRouter } from 'next/navigation';
import { useOfflineCartStore } from '@/lib/store/offlineCart';
import { getApiErrorMessage, unwrapApiData } from '@/lib/api-client';
import { v4 as uuidv4 } from 'uuid';
import { calculateCartItemTotals } from '@/lib/cart-totals';

const useOrderPlacement = (restaurantId, user, selectedTable, isDelivery, socket, isConnected) => {
  const [loading, setIsLoading] = useState(false);
  const isPlacingRef = useRef(false);
  const lastSubmitTimeRef = useRef(0);
  const activeOfflineIdRef = useRef(null);
  const clearCart = useCartStore((state) => state.clearCart);
  const cart = useCartStore((state) => state.cart);
  const router = useRouter();
  const { addOfflineOrder } = useOfflineCartStore();

  // Reset idempotency ID whenever the cart items change
  useEffect(() => {
    activeOfflineIdRef.current = null;
  }, [cart]);

  const placeOrder = async (items, total) => {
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

    const orderItems = items.map(
      ({ dishId, name, quantity, price, note, AddOns, modifierGroups }) => {
        const { basePrice, addOnsTotal, modifiersTotal, totalPrice } =
          calculateCartItemTotals({ price, quantity, AddOns, modifierGroups });

        return {
          dishId,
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
              .filter((opt) => opt.quantity > 0)
              .map((opt) => ({
                modifierOptionId: opt.id,
                name: opt.name,
                quantity: opt.quantity,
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

    const orderPayload = {
      type: isDelivery ? "delivery" : "dine_in",
      tableId: isDelivery ? null : selectedTable?.id,
      restaurantId,
      guests: 1,
      userId: user?.id,
      total,
      items: orderItems,
    };

    try {
      if (typeof navigator !== "undefined" && navigator.onLine) {
        // Send the offlineId with the online request for idempotency
        const response = await axios.post("/api/order/create", { ...orderPayload, offlineId });
        const data = unwrapApiData(response.data);
        toast.success("Order placed successfully!", { duration: 2000 });
        if (isConnected && socket) {
          socket.emit("order-placed", { order: data.order, room: restaurantId });
        }
        activeOfflineIdRef.current = null;
        clearCart();
        router.push("/waiter");
      } else {
        const allowedOfflineRoles = ["waiter", "cashier", "owner", "manager"];
        if (allowedOfflineRoles.includes(user?.role)) {
          await addOfflineOrder({ ...orderPayload, offlineId }, user?.role);
          toast.success("You are offline. Order queued and will sync automatically when back online.", { duration: 3000 });
          activeOfflineIdRef.current = null;
          clearCart();
          router.push("/waiter");
        } else {
          toast.error("You are not authorized to place offline orders.");
        }
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "An error occurred while placing the order."));
      console.error(error);
    } finally {
      isPlacingRef.current = false;
      setIsLoading(false);
    }
  };

  return { placeOrder, loading };
};

export default useOrderPlacement;