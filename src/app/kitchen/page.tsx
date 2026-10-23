"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import KitchenSkeleton from "@/components/kitchen/kitchenSkeleton";
import { Button } from "@/components/ui/button";
import { Settings, Monitor } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import Link from "next/link";
import { unwrapApiData } from "@/lib/api-client";
import { OrderSummary } from "@/types/pos";

type KitchenStatus = "ordered" | "preparing" | "ready";

export default function KitchenClientPage() {
  const { data: session, status } = useSession();
  const restaurantId = session?.user?.restaurantId;

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const { socket, isConnected } = useSocket(restaurantId);

  // Fetch orders (API should already exclude cancelled/served)
  const fetchOrders = useCallback(async () => {
    if (status !== "authenticated" || !restaurantId) return;

    setLoading(true);
    try {
      const response = await axios.get(`/api/kitchen/${restaurantId}`);
      setOrders(unwrapApiData(response.data) || []);
    } catch (err) {
      console.error("Failed to fetch kitchen orders", err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [status, restaurantId]);

  // Update order state
  const handleOrderUpdate = useCallback((payload: { order: OrderSummary }) => {
    const updatedOrder = payload.order;

    // Remove if order is cancelled or served
    if (["cancelled", "served"].includes(updatedOrder.status)) {
      setOrders((prevOrders) =>
        prevOrders.filter((order) => order.id !== updatedOrder.id)
      );
      return;
    }

    // Otherwise, update or add order
    setOrders((prevOrders) => {
      const orderIndex = prevOrders.findIndex(
        (order) => order.id === updatedOrder.id
      );
      if (orderIndex > -1) {
        const newOrders = [...prevOrders];
        newOrders[orderIndex] = updatedOrder;
        return newOrders;
      }
      return [...prevOrders, updatedOrder];
    });
  }, []);

  // Initial fetch
  useEffect(() => {
    if (status === "authenticated" && restaurantId) {
      fetchOrders();
    }
  }, [status, restaurantId, fetchOrders]);

  // Socket listeners
  useEffect(() => {
    if (!socket || !isConnected) return;

    socket.on?.("order-status-update", handleOrderUpdate as (...args: unknown[]) => void);
    socket.on?.("order-placed", handleOrderUpdate as (...args: unknown[]) => void);
    socket.on?.("order-served", handleOrderUpdate as (...args: unknown[]) => void);
    socket.on?.("order-cancelled", handleOrderUpdate as (...args: unknown[]) => void);

    return () => {
      socket.off?.("order-status-update", handleOrderUpdate as (...args: unknown[]) => void);
      socket.off?.("order-placed", handleOrderUpdate as (...args: unknown[]) => void);
      socket.off?.("order-served", handleOrderUpdate as (...args: unknown[]) => void);
      socket.off?.("order-cancelled", handleOrderUpdate as (...args: unknown[]) => void);
    };
  }, [socket, isConnected, handleOrderUpdate]);

  // Group orders (exclude cancelled automatically)
  const grouped: Record<KitchenStatus, OrderSummary[]> = {
    ordered: [],
    preparing: [],
    ready: [],
  };
  for (const order of orders) {
    if (order.status in grouped) {
      grouped[order.status as KitchenStatus].push(order);
    }
  }

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  if (loading || status === "loading") {
    return <KitchenSkeleton />;
  }

  const columns: KitchenStatus[] = ["ordered", "preparing", "ready"];

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top bar */}
      <div className="flex justify-between items-center px-4 py-2 border-b bg-background">
        <div className="flex items-center gap-2">
          <span
            className={`h-3 w-3 rounded-full ${
              isConnected ? "bg-green-500" : "bg-red-500"
            }`}
          />
          <span className="text-sm text-muted-foreground">
            {isConnected ? "Online" : "Offline"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ModeToggle />
          <Link href="/kitchen/settings">
            <Button variant="ghost" size="icon">
              <Settings className="h-5 w-5" />
            </Button>
          </Link>

          <Button variant="ghost" size="icon" onClick={toggleFullscreen}>
            <Monitor className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Orders grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 flex-1">
        {columns.map((columnStatus) => (
          <section key={columnStatus}>
            <Card>
              <CardHeader>
                <CardTitle>
                  {columnStatus[0].toUpperCase() + columnStatus.slice(1)} Orders
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({grouped[columnStatus].length})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 max-h-[calc(100vh-180px)] overflow-y-auto">
                {grouped[columnStatus].length > 0 ? (
                  grouped[columnStatus].map((order) => (
                    <KitchenOrderCard
                      key={order.id}
                      order={order}
                      socket={socket}
                      isConnected={isConnected}
                    />
                  ))
                ) : (
                  <p className="text-muted-foreground text-center">
                    No {columnStatus} orders.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}
