"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KitchenOrderCard } from "./KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket";

export default function KitchenClientPage({ initialOrders }) {
  const [orders, setOrders] = useState(initialOrders);
  const { data: session } = useSession();
  const businessId = session?.user.businessId;


  const { socket, isConnected } = useSocket(businessId);

  // Synchronize local state with initialOrders prop
  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    // Only runs this effect if its connected to socket
    if (!socket || !isConnected) {
      console.log("Waiting for socket connection...");
      return;
    }

    console.log("✅ Kitchen Connected to socket:", socket.id);

    //  callback function has a stable reference because it's defined inside the effect
    const onOrderUpdate = (payload) => {
      if (!payload || !payload.order) {
        console.error("Received an invalid order update payload:", payload);
        return;
      }
      const updatedOrder = payload.order;
      console.log(`Received order update: Order ${updatedOrder.id} is now ${updatedOrder.status}.`);
      setOrders((prev) => {
        const existingIndex = prev.findIndex((o) => o.id === updatedOrder.id);
        
        if (existingIndex > -1) {
          const newOrders = [...prev];
          newOrders[existingIndex] = updatedOrder;
          return newOrders;
        }

        return [updatedOrder, ...prev];
      });
    };

    socket.on("order-approved", onOrderUpdate);
    socket.on("order-status-update", onOrderUpdate);

    
    return () => {
      console.log("Removing socket event listeners.");
      socket.off("order-approved", onOrderUpdate);
      socket.off("order-status-update", onOrderUpdate);
    };

  }, [socket, isConnected]);

  const grouped = { confirmed: [], preparing: [], ready: [] };
  if (orders) {
    for (const order of orders) {
      if (grouped[order.status]) grouped[order.status].push(order);
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
      {["confirmed", "preparing", "ready"].map((status) => (
        <section key={status}>
          <Card>
            <CardHeader>
              <CardTitle>{status[0].toUpperCase() + status.slice(1)} Orders</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 max-h-[calc(100vh-150px)] overflow-y-auto">
              {grouped[status].length > 0 ? (
                grouped[status].map((order) => (
                  <KitchenOrderCard key={order.id} order={order} socket={socket} isConnected={isConnected} />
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