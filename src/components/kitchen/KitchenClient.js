// KitchenClientPage.js
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KitchenOrderCard } from "./KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket"; // <-- Use the robust hook

export default function KitchenClientPage({ initialOrders }) {
  const [orders, setOrders] = useState(initialOrders);
  const { data: session } = useSession();
  const businessId = session?.user.businessId; // <-- Get dynamic businessId
  const socket = useSocket(businessId); // <-- Use the hook here

  useEffect(() => {
    if (!socket || !socket.connected) return;

    console.log("✅ Kitchen Connected to socket:", socket.id);

    // This listener is now correct and will update the kitchen UI
    // when a cashier approves an order.
    socket.on("order-approved", (updatedOrder) => {
      console.log("Received a new order update:", updatedOrder);
      setOrders((prev) => {
        // Find and replace the updated order in the state
        const withoutOld = prev.filter((o) => o.id !== updatedOrder.id);
        return [updatedOrder, ...withoutOld];
      });
    });

    // Cleanup function to remove the listener when the component unmounts
    return () => {
      socket.off("order-approved");
    };
    
  }, [socket]); // <-- Correct dependency array

  const grouped = {
    confirmed: [],
    preparing: [],
    ready: [],
  };

  for (const order of orders) {
    if (grouped[order.status]) grouped[order.status].push(order);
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
                  <KitchenOrderCard key={order.id} order={order} />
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