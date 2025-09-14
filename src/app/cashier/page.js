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
  import { Button } from "@/components/ui/button";
  import Link from "next/link";
  import { HandPlatter, Settings, Settings2 } from "lucide-react";

  export default function CashierClient() {
    const { data: session, status } = useSession();
    const restaurantId = session?.user?.restaurantId;
    const { socket, isConnected } = useSocket(restaurantId);
    const [pendingOrders, setPendingOrders ] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchAllOrders = useCallback(async () => {
      if (status !== "authenticated" || !restaurantId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const response = await axios.get("/api/cashier/");
        setPendingOrders(response.data);
      } catch (err) {
        console.error(
          "Failed to fetch pending orders from API. Displaying offline orders.",
          err
        );
      } finally {
        setLoading(false);
      }
    }, [status, restaurantId]);

    const handleNewOrder = useCallback((newOrder) => {
      // console.log("New order received:", newOrder);
      setPendingOrders((prev) => [...prev, newOrder.order]);
    }, []);

    const handleOrderUpdate = useCallback((updatedOrder) => {
      // console.log("Order update received:", updatedOrder);
      setPendingOrders((prev) => {
        // Check if the order is cancelled or completed
        // console.log("status :", updatedOrder.order.status);
        if (
          updatedOrder.order.status === "cancelled" ||
          updatedOrder.order.status === "completed"
        ) {
          return prev.filter((order) => order.id !== updatedOrder.order.id);
        } else {
          // If not, just update the existing order in the list
          return prev.map((order) =>
            order.id === updatedOrder.order.id ? updatedOrder.order : order
          );
        }
      });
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
            if(socket && isConnected) {
              socket.emit("order-approved", {
                order: updatedOrder,
                room: restaurantId,
              });
            
              toast.success("Sent order to kitchen", {duration: 2000});
            }
            // Local removal for a faster UI
            handleOrderRemove(orderId);
          }
        } catch (err) {
          console.error("Error approving order:", err);
          toast.error("Failed to approve order");
        }
      },
      [socket, isConnected, restaurantId, handleOrderRemove]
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
             const updatedOrder = res.data;
            toast.success("Order cancelled successfully", {duration: 2000});
          
             if (socket && isConnected) {
              socket.emit("order-status-update", {
                order: updatedOrder,
                room: restaurantId,
              });}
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
      if (status === "authenticated" && restaurantId) {
        fetchAllOrders();
        const handleOnline = () => fetchAllOrders();
        window.addEventListener("online", handleOnline);
        return () => window.removeEventListener("online", handleOnline);
      }
    }, [status, restaurantId, fetchAllOrders]);

    // Updated useEffect to only use handleOrderUpdate for all status changes from the socket.
    useEffect(() => {
      if (!socket || !isConnected) return;
      socket.on("order-placed", handleNewOrder);
      socket.on("order-approved", handleOrderUpdate);
      socket.on("order-status-update", handleOrderUpdate);
      return () => {
        socket.off("order-placed", handleNewOrder);
        socket.off("order-approved", handleOrderUpdate);
        socket.off("order-status-update", handleOrderUpdate);
      };
    }, [isConnected, socket, handleNewOrder, handleOrderUpdate]);

    if (loading || status === "loading") {
      return <CashierSkeleton />;
    }

    return (
      <div className="p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          {/* Title + Status */}
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-popover-foreground">
              Cashier Panel
            </h1>
            <span
              className={`flex items-center gap-1 text-sm font-medium ${
                isConnected ? "text-green-600" : "text-red-600"
              }`}
              title={isConnected ? "Online" : "Offline"}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isConnected ? "bg-green-500" : "bg-red-500"
                }`}
              />
              {isConnected ? "Online" : "Offline"}
            </span>
          </div>
          {/* Actions */}
          <div className="flex items-center gap-3 flex-wrap">
            <ModeToggle />
            <Link href="/waiter">
              <Button variant="outline" className="flex items-center gap-2">
                <HandPlatter className="h-4 w-4" />
                Waiter Panel
              </Button>
            </Link>
            <Link href={"/cashier/settings"}>
              <Button variant="outline" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Settings
              </Button>
            </Link>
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
