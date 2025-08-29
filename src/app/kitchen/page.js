"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import KitchenSkeleton from "@/components/kitchen/kitchenSkeleton";

export default function KitchenClientPage() {
  const { data: session, status } = useSession();
  const businessId = session?.user.businessId;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const { socket, isConnected } = useSocket(businessId);

  // 1. Refactored fetchOrders function
  const fetchOrders = useCallback(async () => {
    if (status !== "authenticated" || !businessId) return;

    setLoading(true);
    try {
      const response = await axios.get("/api/kitchen/[id]");
      setOrders(response.data || []);
    } catch (err) {
      console.error("Failed to fetch kitchen orders", err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [status, businessId]);

  // 2. New handler to manage local state based on socket events
  const handleOrderUpdate = useCallback((payload) => {
    const updatedOrder = payload.order;
    setOrders((prevOrders) => {
      const orderIndex = prevOrders.findIndex(
        (order) => order.id === updatedOrder.id
      );
      if (orderIndex > -1) {
        // Update an existing order
        const newOrders = [...prevOrders];
        newOrders[orderIndex] = updatedOrder;
        return newOrders;
      } else {
        // Add a new order (e.g., from a cashier)
        return [...prevOrders, updatedOrder];
      }
    });
  }, []);

  // 3. Handler to remove an order when its status is 'on_dine', 'completed', or 'cancelled'
  const handleOrderRemoval = useCallback((payload) => {
    const removedOrderId = payload.order.id;
    setOrders((prevOrders) =>
      prevOrders.filter((order) => order.id !== removedOrderId)
    );
  }, []);

  // ➡️ Initial data fetch and session management
  useEffect(() => {
    if (status === "authenticated" && businessId) {
      fetchOrders();
    }
  }, [status, businessId, fetchOrders]);

  // ➡️ Socket listeners for direct state manipulation
  useEffect(() => {
    if (!socket || !isConnected) return;

    // Listen for updates
    socket.on("order-status-update", handleOrderUpdate);
    socket.on("order-approved", handleOrderUpdate);
    socket.on("order-placed", handleOrderUpdate); // Listen for new orders

    // Listen for removals
    socket.on("order-served", handleOrderRemoval);
    socket.on("order-cancelled", handleOrderRemoval);

    return () => {
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("order-approved", handleOrderUpdate);
      socket.off("order-placed", handleOrderUpdate);
      socket.off("order-served", handleOrderRemoval);
      socket.off("order-cancelled", handleOrderRemoval);
    };
  }, [socket, isConnected, handleOrderUpdate, handleOrderRemoval]);

  const grouped = { confirmed: [], preparing: [], ready: [] };
  if (orders) {
    for (const order of orders) {
      if (grouped[order.status]) grouped[order.status].push(order);
    }
  }

  if (loading || status === "loading") {
    return <KitchenSkeleton />;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
      {["confirmed", "preparing", "ready"].map((status) => (
        <section key={status}>
          <Card>
            <CardHeader>
              <CardTitle>
                {status[0].toUpperCase() + status.slice(1)} Orders
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 max-h-[calc(100vh-150px)] overflow-y-auto">
              {grouped[status].length > 0 ? (
                grouped[status].map((order) => (
                  <KitchenOrderCard
                    key={order.id}
                    order={order}
                    socket={socket}
                    isConnected={isConnected}
                  />
                ))
              ) : (
                <p className="text-muted-foreground text-center">
                  No {status} orders.
                </p>
              )}
            </CardContent>
          </Card>
        </section>
      ))}
    </div>
  );
}
