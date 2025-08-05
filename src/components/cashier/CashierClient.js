"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import CashierCard from "@/components/cashier/CashierCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

export default function CashierClient({ initialOrders }) {
  const [pendingOrders, setPendingOrders] = useState(initialOrders);
  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const socket = useSocket(businessId); // Use the same socket hook and room as the waiter

 useEffect(() => {
    if (socket && socket.connected) {
      console.log("✅ Cashier Client Connected to socket:", socket.id);

      // This listener is correct.
      socket.on("order-placed", (newOrder) => {
        console.log("Received a new order from waiter:", newOrder);
        setPendingOrders((prev) => [newOrder, ...prev]);
      });
      
      // FIX: Add the missing listener for when an order is approved.
      socket.on("order-approved", (updatedOrder) => {
        console.log("Received an approved order update:", updatedOrder);
        setPendingOrders((prev) => prev.filter((o) => o.id !== updatedOrder.id));
      });
    }   
    return () => {
      if (socket) {
        socket.off("order-placed");
        socket.off("order-approved");
      }
    };
  }, [socket]);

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
            <CashierCard pendingOrders={pendingOrders} />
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