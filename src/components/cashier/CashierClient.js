"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import CashierCard from "@/components/cashier/CashierCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { ModeToggle } from "../mode-toggle";
import { useCartStore } from "@/lib/store/cart";

export default function CashierClient({ initialOrders }) {
  const [pendingOrders, setPendingOrders] = useState(initialOrders || []);
  const [online, setOnline] = useState(true);

  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  const offlineOrders = useCartStore((s) => s.ordersQueue); // Offline orders from IndexedDB

  // Listen to browser online/offline
  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    setOnline(navigator.onLine);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Initialize orders (online + offline)
  useEffect(() => {
    setPendingOrders([...initialOrders, ...offlineOrders]);
  }, [initialOrders, offlineOrders]);

  // Socket listeners
  useEffect(() => {
    if (!socket || !isConnected) return;

    const onOrderUpdate = (payload) => {
      if (!payload?.order) return;
      const updatedOrder = payload.order;

      setPendingOrders((prev) => {
        const exists = prev.some((o) => o.id === updatedOrder.id || o.offlineId === updatedOrder.offlineId);

        // Remove confirmed or completed orders
        if (["confirmed", "completed", "canceled"].includes(updatedOrder.status)) {
          return prev.filter(
            (o) => o.id !== updatedOrder.id && o.offlineId !== updatedOrder.offlineId
          );
        }

        // Update or add
        if (exists) {
          return prev.map((o) =>
            o.id === updatedOrder.id || o.offlineId === updatedOrder.offlineId
              ? updatedOrder
              : o
          );
        } else {
          return [updatedOrder, ...prev];
        }
      });
    };

    socket.on("order-placed", onOrderUpdate);
    socket.on("order-approved", onOrderUpdate);

    return () => {
      socket.off("order-placed", onOrderUpdate);
      socket.off("order-approved", onOrderUpdate);
    };
  }, [isConnected, socket]);

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-popover-foreground">Cashier Panel</h1>
        <div className="flex items-center gap-4">
          <span
            className={`w-3 h-3 rounded-full ${
              online && isConnected ? "bg-green-500" : "bg-red-500"
            }`}
            title={online && isConnected ? "Online" : "Offline"}
          />
          <ModeToggle />
        </div>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="pending">Pending Orders</TabsTrigger>
          <TabsTrigger value="Management">Management</TabsTrigger>
          <TabsTrigger value="Inventory">Inventory</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          {pendingOrders.length === 0 ? (
            <p className="text-muted-foreground">No pending orders.</p>
          ) : (
            <CashierCard
              pendingOrders={pendingOrders}
              isConnected={isConnected}
              socket={socket}
              offlineOrders={offlineOrders}
            />
          )}
        </TabsContent>

        <TabsContent value="Management">
          <p className="text-muted-foreground">
            Management features will be available soon.
          </p>
        </TabsContent>

        <TabsContent value="Inventory">
          <p className="text-muted-foreground">
            Inventory features will be available soon.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
