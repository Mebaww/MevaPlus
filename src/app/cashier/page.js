"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../components/ui/tabs";
import { ModeToggle } from "../../components/mode-toggle";
import { useCartStore } from "@/lib/store/cart";
import CashierCard from "@/components/cashier/CashierCard";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import toast from "react-hot-toast";
import CashierSkeleton from "@/components/cashier/cashierSkeleton";

export default function CashierClient() {
  const { data: session, status } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  const [loading, setLoading] = useState(true);
  const [pendingOrders, setPendingOrders] = useState([]);
  const offlineOrders = useCartStore((s) => s.ordersQueue);

  const fetchAllOrders = useCallback(async () => {
    if (status !== "authenticated" || !businessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await axios.get("/api/cashier/");
      const serverOrders = response.data || [];
      setPendingOrders([...serverOrders, ...offlineOrders]);
    } catch (err) {
      console.error(
        "Failed to fetch pending orders from API. Displaying offline orders.",
        err
      );
      setPendingOrders(offlineOrders);
    } finally {
      setLoading(false);
    }
  }, [status, businessId, offlineOrders]);

  const handleNewOrder = useCallback((newOrder) => {
    console.log("New order received:", newOrder);
    setPendingOrders((prev) => [...prev, newOrder.order]);
  }, []);

  console.log("Pending orders:", pendingOrders);
  const handleOrderUpdate = useCallback((updatedOrder) => {
    console.log("Order update received:", updatedOrder);
    setPendingOrders((prev) =>
      prev.map((order) =>
        order.id === updatedOrder.id ? updatedOrder : order
      )
    );
  }, []);

  const handleOrderRemove = useCallback((orderId) => {
    setPendingOrders((prev) => prev.filter((order) => order.id !== orderId));
  }, []);

  const handleApprove = useCallback(
    async (orderId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot approve orders.");
        return;
      }
      try {
        const res = await axios.patch(`/api/order/approve/cashier/${orderId}`);
        if (res.status === 200) {
          const updatedOrder = res.data;
          if (socket && isConnected) {
            socket.emit("order-approved", {
              order: updatedOrder,
              room: businessId,
            });
            toast.success("Sent order to kitchen");
          }
          handleOrderRemove(orderId);
        }
      } catch (err) {
        console.error("Error approving order:", err);
        toast.error("Failed to approve order");
      }
    },
    [socket, isConnected, businessId, handleOrderRemove]
  );

  const handleCancel = useCallback(
    async (orderId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot cancel orders.");
        return;
      }
      try {
        const res = await axios.post("/api/order/cancel", { orderId });
        if (res.status === 200) {
          toast.success("Order cancelled successfully");
          handleOrderRemove(orderId);
        }
      } catch (err) {
        console.error("Failed to cancel order:", err);
        toast.error("Failed to cancel order");
      }
    },
    [isConnected, handleOrderRemove]
  );

  useEffect(() => {
    if (status === "authenticated" && businessId) {
      fetchAllOrders();
      const handleOnline = () => fetchAllOrders();
      window.addEventListener("online", handleOnline);
      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, businessId, fetchAllOrders]);

  useEffect(() => {
    if (!socket || !isConnected) return;
    socket.on("order-placed", handleNewOrder);
    socket.on("order-approved", handleOrderUpdate);
    socket.on("order-status-update", handleOrderUpdate);
    socket.on("order-cancelled", handleOrderRemove);
    return () => {
      socket.off("order-placed", handleNewOrder);
      socket.off("order-approved", handleOrderUpdate);
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("order-cancelled", handleOrderRemove);
    };
  }, [isConnected, socket, handleNewOrder, handleOrderUpdate, handleOrderRemove]);

  if (loading || status === "loading") {
    return <CashierSkeleton />;
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-popover-foreground">
          Cashier Panel
        </h1>
        <div className="flex items-center gap-4">
          <span
            className={`w-3 h-3 rounded-full ${
              isConnected ? "bg-green-500" : "bg-red-500"
            }`}
            title={isConnected ? "Online" : "Offline"}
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
              onApprove={handleApprove}
              onCancel={handleCancel}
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