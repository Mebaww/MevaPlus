"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { 
  ongoingOrdersCache, 
  tableCache 
} from "@/lib/cache/client-cache";
import { unwrapApiData } from "@/lib/api-client";

type OrderPayload = {
  order: {
    id: number | string;
    [key: string]: unknown;
  };
};

export const useCacheUpdater = (): void => {
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleOrderUpdate = async (payload: unknown) => {
      const typedPayload = payload as OrderPayload;
      const updatedOrder = typedPayload?.order;
      if (!updatedOrder?.id) return;

      const currentOngoing = (await ongoingOrdersCache.get<Array<{ id: number | string }>>(restaurantId)) || [];
      const updatedOngoing = currentOngoing.map((order) =>
        order.id === updatedOrder.id ? updatedOrder : order
      );
      await ongoingOrdersCache.set(updatedOngoing, restaurantId);
    };

    const handleNewOrder = async (payload: unknown) => {
      const typedPayload = payload as OrderPayload;
      const newOrder = typedPayload?.order;
      if (!newOrder) return;

      const currentOngoing = (await ongoingOrdersCache.get<unknown[]>(restaurantId)) || [];
      await ongoingOrdersCache.set([...currentOngoing, newOrder], restaurantId);
    };

    const handleTableUpdate = async () => {
      try {
        const res = await fetch("/api/waiter/tables");
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || "Failed to refresh tables");
        }
        await tableCache.set(unwrapApiData(payload), restaurantId);
      } catch (error) {
        console.error("Failed to update tables cache:", error);
      }
    };

    socket.on("order-placed", handleNewOrder);
    socket.on("order-status-update", handleOrderUpdate);
    socket.on("table-status-update", handleTableUpdate);

    return () => {
      socket.off("order-placed", handleNewOrder);
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("table-status-update", handleTableUpdate);
    };
  }, [socket, isConnected, restaurantId]);
};

export default useCacheUpdater;
