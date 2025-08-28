// components/kitchen/KitchenClientPage.js

"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";

export default function KitchenClientPage() {
  const { data: session, status } = useSession();
  const businessId = session?.user.businessId;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const { socket, isConnected } = useSocket(businessId);

  // ➡️ Fetches all orders for the kitchen view
  const fetchOrders = useCallback(async () => {
    // Only fetch if authenticated and online
    if (status !== "authenticated" || !businessId) return;

    setLoading(true);
    try {
      // Assuming you have an API route like /api/kitchen/orders
      const response = await axios.get("/api/kitchen/[id]");
      setOrders(response.data || []);
    } catch (err) {
      console.error("Failed to fetch kitchen orders", err);
      setOrders([]); // Set to empty array on error
    } finally {
      setLoading(false);
    }
  }, [status, businessId]);

  // ➡️ Effect for initial data fetch and session management
  useEffect(() => {
    if (status === "authenticated" && businessId) {
      fetchOrders();
    }
  }, [status, businessId, fetchOrders]);

  // ➡️ Effect for socket listeners
  useEffect(() => {
    if (!socket || !isConnected) return;

    const onOrderUpdate = (payload) => {
      console.log("Socket event received, re-fetching kitchen orders...");
      fetchOrders();
    };

    socket.on("order-approved", onOrderUpdate);
    socket.on("order-status-update", onOrderUpdate);

    return () => {
      console.log("Removing socket event listeners.");
      socket.off("order-approved", onOrderUpdate);
      socket.off("order-status-update", onOrderUpdate);
    };
  }, [socket, isConnected, fetchOrders]);

  const grouped = { confirmed: [], preparing: [], ready: [] };
  if (orders) {
    for (const order of orders) {
      if (grouped[order.status]) grouped[order.status].push(order);
    }
  }
  
  // A simple loading skeleton
  if (loading || status === "loading") {
      return (
          <ResponsiveLayout>
            <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <Skeleton className="h-[calc(100vh-100px)] w-full rounded-xl bg-muted/50" />
              <Skeleton className="h-[calc(100vh-100px)] w-full rounded-xl bg-muted/50" />
              <Skeleton className="h-[calc(100vh-100px)] w-full rounded-xl bg-muted/50" />
            </div>
          </ResponsiveLayout>
      );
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