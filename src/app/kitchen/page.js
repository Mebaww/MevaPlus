"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import KitchenSkeleton from "@/components/kitchen/kitchenSkeleton";
import { Button } from "@/components/ui/button";
import { Settings, Monitor, Wifi } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import Link from "next/link";

export default function KitchenClientPage() {
  const { data: session, status } = useSession();
  const restaurantId = session?.user.restaurantId;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket, isConnected } = useSocket(restaurantId);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Fetch orders
  const fetchOrders = useCallback(async () => {
    if (status !== "authenticated" || !restaurantId) return;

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
  }, [status, restaurantId]);

  // Update order state
  const handleOrderUpdate = useCallback((payload) => {
    const updatedOrder = payload.order;
    setOrders((prevOrders) => {
      const orderIndex = prevOrders.findIndex(
        (order) => order.id === updatedOrder.id
      );
      if (orderIndex > -1) {
        const newOrders = [...prevOrders];
        newOrders[orderIndex] = updatedOrder;
        return newOrders;
      } else {
        return [...prevOrders, updatedOrder];
      }
    });
  }, []);

  // Remove order when status changes
  const handleOrderRemoval = useCallback((payload) => {
    const removedOrderId = payload.order.id;
    setOrders((prevOrders) =>
      prevOrders.filter((order) => order.id !== removedOrderId)
    );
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

    socket.on("order-status-update", handleOrderUpdate);
    socket.on("order-approved", handleOrderUpdate);
    socket.on("order-placed", handleOrderUpdate);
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

  // Group orders
  const grouped = { confirmed: [], preparing: [], ready: [] };
  if (orders) {
    for (const order of orders) {
      if (grouped[order.status]) grouped[order.status].push(order);
    }
  }

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  if (loading || status === "loading") {
    return <KitchenSkeleton />;
  }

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
        {["confirmed", "preparing", "ready"].map((status) => (
          <section key={status}>
            <Card>
              <CardHeader>
                <CardTitle>
                  {status[0].toUpperCase() + status.slice(1)} Orders
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 max-h-[calc(100vh-180px)] overflow-y-auto">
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
    </div>
  );
}
