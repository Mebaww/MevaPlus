"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { 
  menuCache, 
  tableCache, 
  deliveryCache, 
  ongoingOrdersCache 
} from "@/components/indexeddb";

export const useCacheUpdater = () => {
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleOrderUpdate = async (payload) => {
      const updatedOrder = payload.order;
      
      // Update ongoing orders cache
      const currentOngoing = await ongoingOrdersCache.get() || [];
      const updatedOngoing = currentOngoing.map(order =>
        order.id === updatedOrder.id ? updatedOrder : order
      );
      await ongoingOrdersCache.set(updatedOngoing);
    };

    const handleNewOrder = async (payload) => {
      const newOrder = payload.order;
      
      // Add to ongoing orders cache
      const currentOngoing = await ongoingOrdersCache.get() || [];
      await ongoingOrdersCache.set([...currentOngoing, newOrder]);
    };

    const handleTableUpdate = async (payload) => {
      // Refresh tables cache on table changes
      try {
        const res = await fetch("/api/waiter/tables");
        const tablesData = await res.json();
        await tableCache.set(tablesData);
      } catch (error) {
        console.error('Failed to update tables cache:', error);
      }
    };

    // Listen for real-time updates
    socket.on("order-placed", handleNewOrder);
    socket.on("order-status-update", handleOrderUpdate);
    socket.on("table-status-update", handleTableUpdate);

    return () => {
      socket.off("order-placed", handleNewOrder);
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("table-status-update", handleTableUpdate);
    };
  }, [socket, isConnected]);
};