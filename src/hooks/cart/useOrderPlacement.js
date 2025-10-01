"use client";

import { useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useCartStore } from "@/lib/store/cart";
import { useRouter } from 'next/navigation';
import { useOfflineCartStore } from '@/lib/store/offlineCart';
import { v4 as uuidv4 } from 'uuid';

const useOrderPlacement = (restaurantId, user, selectedTable, isDelivery, socket, isConnected) => {
  const [loading, setIsLoading] = useState(false);
  const clearCart = useCartStore((state) => state.clearCart);
  const router = useRouter();
  const { addOfflineOrder } = useOfflineCartStore();

  const placeOrder = async (items, total) => {
    setIsLoading(true);

    const orderItems = items.map(
      ({ dishId, name, quantity, price, note, AddOns, modifierGroups }) => {
        const basePrice = price * quantity;
        
        // Correctly calculate add-ons total
        const addOnsTotal = (AddOns || []).reduce(
          (acc, addon) => acc + addon.price * (addon.quantity || 0),
          0
        );
        
        const modifiersTotal = (modifierGroups || []).reduce(
          (groupSum, group) => {
            const optionsTotal = (group.selectedOptions || []).reduce(
              (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
              0
            );
            return groupSum + optionsTotal;
          },
          0
        );
        const totalPrice = basePrice + addOnsTotal + modifiersTotal;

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

    // Always generate a unique ID, regardless of online/offline status
    const offlineId = uuidv4();
    const orderPayload = {
      type: isDelivery ? "delivery" : "dine_in",
      tableId: isDelivery ? null : selectedTable?.id,
      restaurantId,
      guests: 1,
      userId: user.id,
      total,
      items: orderItems,
    };

    try {
      if (navigator.onLine) {
        // Send the offlineId with the online request for idempotency
        const { data } = await axios.post("/api/order/create", { ...orderPayload, offlineId });
        if (data.success) {
          toast.success("Order placed successfully!", { duration: 2000 });
          if (isConnected) {
            socket.emit("order-placed", { order: data.order, room: restaurantId });
            console.log("Socket emitted order-placed", data.order);
          }
          clearCart();
          router.push("/waiter");
        } else {
          toast.error(data.error || "Failed to place order.");
        }
      } else {
        if (user.role === "cashier" || user.role === "owner" || user.role === "manager") {
          await addOfflineOrder({ ...orderPayload, offlineId }, user?.role);
          toast.success("You are offline. Order queued and will sync later.", { duration: 2000 });
          clearCart();
          router.push("/waiter");
        } else {
          toast.error("Only cashiers, owners, and managers can place offline orders.");
        }
      }
    } catch (error) {
      toast.error("An error occurred while placing the order.");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return { placeOrder, loading };
};

export default useOrderPlacement;