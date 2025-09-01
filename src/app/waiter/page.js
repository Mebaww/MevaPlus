"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import Menu from "@/components/waiter/menu/Menu";
import OngoingOrders from "@/components/waiter/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import TopBar from "@/components/shared/topbar";
import { Skeleton } from "@/components/ui/skeleton";
import { cacheMenu, getCachedMenu } from "@/lib/cache/MenuCache";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { AlertDialog, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { AlertDialogContent } from "@radix-ui/react-alert-dialog";


const sortOrders = (orders) => {
  return [...orders].sort((a, b) => {
    if (a.status === "ready" && b.status !== "ready") return -1;
    if (a.status !== "ready" && b.status === "ready") return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
};

export default function POSDashboard() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    categories: [],
    allDishes: [],
    ongoingOrders: [],
    completedOrders: []
  });
  const [showNotificationPrompt, setShowNotificationPrompt] = useState(false);

  const tenantId = session?.user?.tenantId;
  const { socket, isConnected } = useSocket(tenantId);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [menuRes, ordersRes] = await Promise.all([
        axios.get("/api/waiter/dishes"),
        axios.get(`/api/order/get`),
      ]);

      const ongoing = ordersRes.data.filter(
        // The only orders that are NOT ongoing are completed or cancelled.
        (order) => order.status !== "completed" && order.status !== "cancelled"
      );
      const completed = ordersRes.data.filter(
        // These are the only statuses that should be in the completed list.
        (order) => order.status === "completed" || order.status === "cancelled"
      );

      const payload = {
        ...menuRes.data,
        ongoingOrders: sortOrders(ongoing),
        completedOrders: completed
      };

      setData(payload);
      await cacheMenu({
        categories: menuRes.data.categories,
        allDishes: menuRes.data.allDishes,
      });
    } catch (err) {
      console.warn("API failed, trying cache...", err);
      const cached = await getCachedMenu();
      setData({
        ...(cached || { categories: [], allDishes: [] }),
        ongoingOrders: [],
        completedOrders: []
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleNewOrder = useCallback((payload) => {
    const newOrder = payload.order;
    setData((prev) => ({
      ...prev,
      ongoingOrders: sortOrders([...prev.ongoingOrders, newOrder]),
    }));
  }, []);

  const handleStatusUpdate = useCallback((payload) => {
    const updatedOrder = payload.order;

    // A. Check if the order is becoming a final status
    if (updatedOrder.status === "completed" || updatedOrder.status === "cancelled") {
      // Move the order from ongoing to completed list
      setData((prev) => ({
        ...prev,
        ongoingOrders: prev.ongoingOrders.filter((order) => order.id !== updatedOrder.id),
        completedOrders: [...prev.completedOrders, updatedOrder],
      }));
    } else {
      // B. If the order is NOT a final status, just update its details in the ongoing list
      setData((prev) => {
        // Find if the order exists in the ongoing list
        const orderExists = prev.ongoingOrders.some(o => o.id === updatedOrder.id);
        
        let newOngoingOrders;
        if (orderExists) {
          // If it exists, update it in place
          newOngoingOrders = prev.ongoingOrders.map(order =>
            order.id === updatedOrder.id ? updatedOrder : order
          );
        } else {
          // If it doesn't exist (e.g., it was just created), add it to the list
          newOngoingOrders = [...prev.ongoingOrders, updatedOrder];
        }

        // Check for 'ready' status for notifications
        const isAlreadyReady = prev.ongoingOrders.some(o => o.id === updatedOrder.id && o.status === 'ready');
        if (updatedOrder.status === 'ready' && !isAlreadyReady) {
          if (typeof window !== 'undefined' && "Notification" in window && Notification.permission === 'granted') {
            new Notification(`Order #${updatedOrder.id} is Ready!`, {
              body: "The order is now ready for service.",
              icon: "/icon512_maskable.png",
              sound: "/sounds/notification.mp3",
              badge: "/icon512_maskable.png"
            });
          }
        }
        
        return {
          ...prev,
          ongoingOrders: sortOrders(newOngoingOrders),
        };
      });
    }
  }, []);


  const serveOrder = useCallback(async (orderId) => {
    const orderToServe = data.ongoingOrders.find(o => o.id === orderId);

    if (!navigator.onLine) {
      toast.error("You are offline. Cannot serve orders from the server.");
      return;
    }

    setData((prev) => ({
      ...prev,
      ongoingOrders: prev.ongoingOrders.map(order =>
        order.id === orderId ? { ...order, status: 'on_dine' } : order
      ),
    }));
    toast.success(`Order #${orderId} served!`);

    try {
      await axios.patch(`/api/order/serve/${orderId}`);
    } catch (err) {
      console.error(err);
      toast.error("Failed to serve order. Reverting change.");

      setData((prev) => ({
        ...prev,
        ongoingOrders: sortOrders(prev.ongoingOrders.map(order =>
          order.id === orderId ? orderToServe : order
        )),
      }));
    }
  }, [data.ongoingOrders]);

  const handleNotificationRequest = () => {
    if ("Notification" in window) {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          toast.success("Notifications enabled!");
          setShowNotificationPrompt(false);
        } else {
          toast.error("Notifications were not enabled. You can enable them in your browser settings.");
          setShowNotificationPrompt(false);
        }
      });
    }
  };

  useEffect(() => {
    if (status === "authenticated" && tenantId) {
      fetchData();
      const handleOnline = () => fetchData();
      window.addEventListener("online", handleOnline);

      if (typeof window !== 'undefined' && "Notification" in window && Notification.permission === 'default') {
        setShowNotificationPrompt(true);
      }

      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, tenantId, fetchData]);

  useEffect(() => {
    if (socket && isConnected) {
      socket.on("order-placed", handleNewOrder);
      socket.on("order-status-update", handleStatusUpdate);
      socket.on("order-approved", handleStatusUpdate);
      return () => {
        socket.off("order-approved", handleStatusUpdate);
        socket.off("order-placed", handleNewOrder);
        socket.off("order-status-update", handleStatusUpdate);
      };
    }
  }, [socket, isConnected, handleNewOrder, handleStatusUpdate]);

  if (loading || status === "loading") {
    return (
       <ResponsiveLayout>
      <div className="space-y-6 px-2 pb-[80px] pt-2">
        {/* Page Title */}
        <Skeleton className="h-10 w-1/2 rounded-xl bg-ring" />

        {/* Categories */}
        <div className="space-y-3">
          <Skeleton className="h-6 w-1/4 bg-ring" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-20 rounded-full bg-ring" />
            ))}
          </div>
        </div>

        {/* Menu Grid */}
        <div className="space-y-3">
          <Skeleton className="h-6 w-1/3 bg-ring" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-24 w-full rounded-xl bg-ring" />
                <Skeleton className="h-4 w-2/3 bg-ring" />
                <Skeleton className="h-4 w-1/3 bg-ring" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout>
      <TopBar />
      <OngoingOrders orders={data.ongoingOrders} onServe={serveOrder} />
      <Menu categories={data.categories} allDishes={data.allDishes} />

      <AlertDialog open={showNotificationPrompt} onOpenChange={setShowNotificationPrompt}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enable Notifications</AlertDialogTitle>
            <AlertDialogDescription>
              To get real-time alerts when orders are ready, please enable browser notifications.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setShowNotificationPrompt(false)}>
              No thanks
            </Button>
            <Button onClick={handleNotificationRequest}>
              Enable
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ResponsiveLayout>
  );
}