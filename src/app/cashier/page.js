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
import { Skeleton } from "@/components/ui/skeleton";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import toast from "react-hot-toast";

export default function CashierClient() {
  const { data: session, status } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  const [loading, setLoading] = useState(true);
  const [pendingOrders, setPendingOrders] = useState([]);

  const offlineOrders = useCartStore((s) => s.ordersQueue);

  const fetchAllOrders = useCallback(async () => {
    if (status !== "authenticated" || !businessId) return;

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

  // Handler for approving an order
  const handleApprove = useCallback(
    async (orderId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot approve orders.");
        return;
      }

      try {
        const res = await axios.patch(`/api/order/approve/cashier/${orderId}`);
        if (res.status === 200) {
          toast.success("Order approved successfully");
          const updatedOrder = res.data;

          // Broadcast the update via socket to other clients (e.g., kitchen)
          if (socket && isConnected) {
            socket.emit("order-approved", {
              order: updatedOrder,
              room: businessId,
            });
            toast.success("Sent order to kitchen");
          }

          // Trigger a re-fetch to update the current cashier's view
          fetchAllOrders();
        }
      } catch (err) {
        console.error("Error approving order:", err);
        toast.error("Failed to approve order");
      }
    },
    [socket, isConnected, businessId, fetchAllOrders]
  );

  // Handler for canceling an order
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
          // Trigger a re-fetch to update the current cashier's view
          fetchAllOrders();
        }
      } catch (err) {
        console.error("Failed to cancel order:", err);
        toast.error("Failed to cancel order");
      }
    },
    [isConnected, fetchAllOrders]
  );

  // Initial fetch, session checks, and network listeners
  useEffect(() => {
    if (status === "authenticated" && businessId) {
      fetchAllOrders();

      const handleOnline = () => {
        console.log("Network back online, re-fetching all orders...");
        fetchAllOrders();
      };
      window.addEventListener("online", handleOnline);

      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, businessId, fetchAllOrders]);

  // Socket listeners for real-time updates
  useEffect(() => {
    if (!socket || !isConnected) return;

    const onOrderUpdate = (payload) => {
      console.log("Socket event received, re-fetching orders...");
      fetchAllOrders();
    };

    socket.on("order-placed", onOrderUpdate);
    socket.on("order-approved", onOrderUpdate);
    socket.on("order-status-update", onOrderUpdate);

    return () => {
      socket.off("order-placed", onOrderUpdate);
      socket.off("order-approved", onOrderUpdate);
      socket.off("order-status-update", onOrderUpdate);
    };
  }, [isConnected, socket, fetchAllOrders]);

  // Loading skeleton
  if (loading || status === "loading") {
    return (
      <ResponsiveLayout>
        <div className="space-y-4 px-2 pb-[80px] pt-2">
          <Skeleton className="h-10 w-full rounded-xl bg-muted/50" />
          <div className="space-y-3">
            <Skeleton className="h-6 w-1/3 bg-muted/50" />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl bg-muted/50" />
              ))}
            </div>
          </div>
        </div>
      </ResponsiveLayout>
    );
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
            // Pass the data and handler functions to the child component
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
