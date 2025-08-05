"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import CashierCard from "@/components/cashier/CashierCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

export default function CashierClient({ initialOrders }) {
  const [pendingOrders, setPendingOrders] = useState(initialOrders);
  const { data: session, status } = useSession();

  // Conditionally call the hook only when the session data is ready
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  // You can show a loading state if needed

  useEffect(() => {
    if (!isConnected) {
      console.log("Waiting for socket connection...");
      return;
    }

    console.log("✅ Cashier Client Connected to socket:", socket.id);

    const onOrderPlaced = (newOrder) => {
      console.log("Received a new order from waiter:", newOrder);
      setPendingOrders((prev) => [newOrder, ...prev]);
    };

    const onOrderApproved = (updatedOrder) => {
      console.log("Received an approved order update:", updatedOrder);
      setPendingOrders((prev) => prev.filter((o) => o.id !== updatedOrder.id));
    };

    socket.on("order-placed", onOrderPlaced);
    socket.on("order-approved", onOrderApproved);

    return () => {
      socket.off("order-placed", onOrderPlaced);
      socket.off("order-approved", onOrderApproved);
    };
  }, [isConnected, socket]);
  if (status === "loading") {
    return <div>Loading session...</div>;
  }

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6 text-[#03513e]">Cashier Panel</h1>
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
            Management features will be available soon.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
