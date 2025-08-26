"use client"
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import CashierCard from "@/components/cashier/CashierCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { ModeToggle } from "../mode-toggle";

export default function CashierClient({ initialOrders }) {
  const [pendingOrders, setPendingOrders] = useState(initialOrders || '');
  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  useEffect(() => {
    setPendingOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    if (!isConnected || !socket) {
      console.log("Waiting for socket connection...");
      return;
    }

    console.log("✅ Cashier Client Connected to socket:", socket.id);

    const onOrderUpdate = (payload) => {
   
      if (!payload || !payload.order) {
        console.error("Received an invalid order update payload:", payload);
        return;
      }
      const updatedOrder = payload.order;

      setPendingOrders((prev) => {
        const orderExists = prev.some((order) => order.id === updatedOrder.id);

        if (updatedOrder.status === 'confirmed') {
          // If the order is confirmed, remove it from the pending list.
          return prev.filter(order => order.id !== updatedOrder.id);
        }
        
        if (orderExists) {
          // If the order exists, and it's not confirmed, update its details.
          return prev.map(order => (order.id === updatedOrder.id ? updatedOrder : order));
        } else {
          // If the order doesn't exist, it's a new pending order.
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
    <div className="flex justify-between"><h1 className="text-3xl font-bold mb-6 text-popover-foreground">Cashier Panel</h1>
      <ModeToggle /></div>
      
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