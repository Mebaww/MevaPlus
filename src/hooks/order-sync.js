"use client"
import { useEffect, useCallback } from "react";
import { useCartStore } from "@/lib/store/cart";
import { useSocket } from "@/hooks/use-socket"; // Your existing socket hook
import { useSession } from "next-auth/react";
import axios from "axios";

export const useOrderSync = () => {
  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);
  
  const ordersQueue = useCartStore((state) => state.ordersQueue);
  const removeSuccessfullySyncedOrders = useCartStore((state) => state.removeSuccessfullySyncedOrders);

  // The core sync function, now entirely contained in the hook
  const syncAllOfflineOrders = useCallback(async () => {
    // Only proceed if we're online, connected to the socket, and there are orders to sync
    if (!navigator.onLine || !isConnected || ordersQueue.length === 0) {
      return;
    }

    console.log("Starting order sync...");
    const successfulOfflineIds = [];

    // Process all orders in the queue
    for (const order of ordersQueue) {
      try {
        const res = await axios.post("/api/order/create", order);
        
        // 🆕 Emit the socket event after a successful sync 🆕
        if (socket) {
          socket.emit("order_created", { ...res.data, businessId });
        }
        
        // Mark this order for removal from the queue
        successfulOfflineIds.push(order.offlineId);

      } catch (err) {
        console.warn(`Failed to sync order ${order.offlineId}:`, err);
        // You might add logic here to handle a persistent failure, like moving the order to a 'failed' state
      }
    }
    
    // Atomically remove all successfully synced orders from the store
    if (successfulOfflineIds.length > 0) {
      console.log(`Successfully synced ${successfulOfflineIds.length} orders.`);
      removeSuccessfullySyncedOrders(successfulOfflineIds);
    }
  }, [ordersQueue, isConnected, socket, businessId, removeSuccessfullySyncedOrders]);

  // Listen for online status and socket connection changes
  useEffect(() => {
    // Trigger an immediate sync when the component mounts and we're online
    if (navigator.onLine && isConnected) {
      syncAllOfflineOrders();
    }
    
    // Event listeners for future changes
    window.addEventListener("online", syncAllOfflineOrders);
    
    return () => {
      window.removeEventListener("online", syncAllOfflineOrders);
    };
  }, [isConnected, syncAllOfflineOrders]);

  // Return key status values for components to use
  return {
    isOnline: navigator.onLine,
    isSocketConnected: isConnected,
    ordersPending: ordersQueue.length > 0
  };
};