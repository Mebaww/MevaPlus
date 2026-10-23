"use client";

import React, { useEffect, useState, useCallback } from "react";
import axios from "axios";
import Menu from "@/components/waiter/menu/Menu";
import OngoingOrders from "@/components/waiter/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayout";
import TopBar from "@/components/shared/topbar";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { menuCache } from "@/lib/cache/client-cache";
import { useCacheUpdater } from "@/hooks/useCacheUpdater";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { Category, Dish, OrderSummary } from "@/types/pos";

interface WaiterDataState {
  categories: Category[];
  allDishes: Dish[];
  ongoingOrders: OrderSummary[];
  completedOrders: OrderSummary[];
}

interface CachedMenuData {
  categories?: Category[];
  allDishes?: Dish[];
  orders?: OrderSummary[];
}

// Utility functions
const sortOrders = (orders: OrderSummary[]): OrderSummary[] => {
  return [...orders].sort((a, b) => {
    if (a.status === "ready" && b.status !== "ready") return -1;
    if (a.status !== "ready" && b.status === "ready") return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
};

const filterOrders = (orders: OrderSummary[]) => {
  const ongoing = orders.filter(
    (order) => order.status !== "completed" && order.status !== "cancelled"
  );
  const completed = orders.filter(
    (order) => order.status === "completed" || order.status === "cancelled"
  );
  return { ongoing, completed };
};

export default function POSDashboard() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<WaiterDataState>({
    categories: [],
    allDishes: [],
    ongoingOrders: [],
    completedOrders: [],
  });
  const [showNotificationPrompt, setShowNotificationPrompt] = useState(false);

  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  useCacheUpdater();

  // Helper: notify if order becomes ready
  const handleOrderReadyNotification = useCallback(
    (currentOrders: OrderSummary[], updatedOrder: OrderSummary) => {
      if (updatedOrder.status === "ready") {
        const wasAlreadyReady = currentOrders.some(
          (o) => o.id === updatedOrder.id && o.status === "ready"
        );

        if (
          !wasAlreadyReady &&
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          new Notification(`Order #${updatedOrder.id} is Ready!`, {
            body: "The order is now ready for service.",
            icon: "/icon512_maskable.png",
          });
        }
      }
    },
    []
  );

  // Helper: update IndexedDB cache
  const updateCacheWithOrder = useCallback(
    async (updatedOrder: OrderSummary) => {
      if (!restaurantId) return;
      const cached = (await menuCache.get(restaurantId)) as CachedMenuData | null;
      if (cached?.orders) {
        const updatedOrders = cached.orders.map((order) =>
          order.id === updatedOrder.id ? updatedOrder : order
        );
        menuCache.set({ ...cached, orders: updatedOrders }, restaurantId);
      }
    },
    [restaurantId]
  );

  // Data fetching
  const fetchData = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    try {
      // Try cache first
      const cachedMenu = (await menuCache.get(restaurantId)) as CachedMenuData | null;
      if (cachedMenu) {
        const orders = cachedMenu.orders || [];
        const { ongoing, completed } = filterOrders(orders);

        setData({
          categories: cachedMenu.categories || [],
          allDishes: cachedMenu.allDishes || [],
          ongoingOrders: sortOrders(ongoing),
          completedOrders: completed,
        });
      }

      // Fetch fresh data if online
      if (typeof navigator !== "undefined" && navigator.onLine) {
        const [menuRes, ordersRes] = await Promise.all([
          axios.get("/api/waiter/dishes"),
          axios.get("/api/order/get"),
        ]);

        const menuData = unwrapApiData(menuRes.data) as {
          categories?: Category[];
          allDishes?: Dish[];
        };
        const orders = (unwrapApiData(ordersRes.data) || []) as OrderSummary[];
        const { ongoing, completed } = filterOrders(orders);

        const freshData: WaiterDataState = {
          categories: menuData?.categories || [],
          allDishes: menuData?.allDishes || [],
          ongoingOrders: sortOrders(ongoing),
          completedOrders: completed,
        };

        setData(freshData);

        // Cache the menu data with orders
        await menuCache.set(
          {
            ...menuData,
            orders,
          },
          restaurantId
        );
      }
    } catch (error) {
      console.error("Data fetch failed:", error);
      toast.error("Failed to load data");

      setData((prev) => {
        if (!prev.categories.length) {
          return {
            categories: [],
            allDishes: [],
            ongoingOrders: [],
            completedOrders: [],
          };
        }
        return prev;
      });
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  // Socket event handlers
  const handleNewOrder = useCallback(
    (payload: { order: OrderSummary }) => {
      const newOrder = payload?.order;
      if (!newOrder) return;

      setData((prev) => ({
        ...prev,
        ongoingOrders: sortOrders([...prev.ongoingOrders, newOrder]),
      }));

      if (restaurantId) {
        menuCache.get(restaurantId).then((cached) => {
          const cachedMenu = cached as CachedMenuData | null;
          if (cachedMenu) {
            menuCache.set(
              {
                ...cachedMenu,
                orders: [...(cachedMenu.orders || []), newOrder],
              },
              restaurantId
            );
          }
        });
      }
    },
    [restaurantId]
  );

  const handleStatusUpdate = useCallback(
    (payload: { order: OrderSummary }) => {
      const updatedOrder = payload?.order;
      if (!updatedOrder) return;

      setData((prev) => {
        const isFinalStatus = ["completed", "cancelled"].includes(updatedOrder.status);

        if (isFinalStatus) {
          return {
            ...prev,
            ongoingOrders: prev.ongoingOrders.filter(
              (order) => order.id !== updatedOrder.id
            ),
            completedOrders: [...prev.completedOrders, updatedOrder],
          };
        } else {
          const orderExists = prev.ongoingOrders.some(
            (o) => o.id === updatedOrder.id
          );
          const newOngoingOrders = orderExists
            ? prev.ongoingOrders.map((order) =>
                order.id === updatedOrder.id ? updatedOrder : order
              )
            : [...prev.ongoingOrders, updatedOrder];

          handleOrderReadyNotification(prev.ongoingOrders, updatedOrder);

          return { ...prev, ongoingOrders: sortOrders(newOngoingOrders) };
        }
      });

      updateCacheWithOrder(updatedOrder);
    },
    [handleOrderReadyNotification, updateCacheWithOrder]
  );

  // Order actions
  const serveOrder = useCallback(
    async (orderId: number) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        toast.error("You are offline. Cannot serve orders.");
        return;
      }

      const orderToServe = data.ongoingOrders.find((o) => o.id === orderId);
      if (!orderToServe) return;

      // Optimistic update
      setData((prev) => ({
        ...prev,
        ongoingOrders: prev.ongoingOrders.map((order) =>
          order.id === orderId ? { ...order, status: "served" as const } : order
        ),
      }));

      try {
        await axios.patch(`/api/order/serve/${orderId}`);
        toast.success(`Order #${orderId} served!`);
        if (socket && isConnected) {
          socket.emit("order-status-update", {
            order: { ...orderToServe, status: "served" },
            room: restaurantId,
          });
        }
        updateCacheWithOrder({ ...orderToServe, status: "served" });
      } catch (error) {
        console.error("Serve order failed:", error);
        toast.error(getApiErrorMessage(error, "Failed to serve order"));

        // Revert optimistic update
        setData((prev) => ({
          ...prev,
          ongoingOrders: sortOrders(
            prev.ongoingOrders.map((order) =>
              order.id === orderId ? orderToServe : order
            )
          ),
        }));
      }
    },
    [data.ongoingOrders, isConnected, restaurantId, socket, updateCacheWithOrder]
  );

  const handleNotificationRequest = () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          toast.success("Notifications enabled!");
        } else {
          toast.error("Notifications disabled");
        }
        setShowNotificationPrompt(false);
      });
    }
  };

  // Effects
  useEffect(() => {
    if (status === "authenticated" && restaurantId) {
      fetchData();

      const handleOnline = () => {
        fetchData();
      };

      window.addEventListener("online", handleOnline);
      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, restaurantId, fetchData]);

  useEffect(() => {
    if (socket && isConnected) {
      socket.on?.("order-placed", handleNewOrder as (...args: unknown[]) => void);
      socket.on?.("order-status-update", handleStatusUpdate as (...args: unknown[]) => void);
      socket.on?.("order-approved", handleStatusUpdate as (...args: unknown[]) => void);

      return () => {
        socket.off?.("order-placed", handleNewOrder as (...args: unknown[]) => void);
        socket.off?.("order-status-update", handleStatusUpdate as (...args: unknown[]) => void);
        socket.off?.("order-approved", handleStatusUpdate as (...args: unknown[]) => void);
      };
    }
  }, [socket, isConnected, handleNewOrder, handleStatusUpdate]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      setShowNotificationPrompt(true);
    }
  }, []);

  if (loading || status === "loading") {
    return <LoadingSkeleton />;
  }

  return (
    <ResponsiveLayout>
      <TopBar />
      <OngoingOrders orders={data.ongoingOrders} onServe={serveOrder} />
      <Menu categories={data.categories} allDishes={data.allDishes} />

      <NotificationPrompt
        open={showNotificationPrompt}
        onOpenChange={setShowNotificationPrompt}
        onEnable={handleNotificationRequest}
      />
    </ResponsiveLayout>
  );
}

function LoadingSkeleton() {
  return (
    <ResponsiveLayout>
      <div className="space-y-6 px-2 pb-[80px] pt-2">
        <Skeleton className="h-10 w-1/2 rounded-xl bg-ring" />

        <div className="space-y-3">
          <Skeleton className="h-6 w-1/4 bg-ring" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-20 rounded-full bg-ring" />
            ))}
          </div>
        </div>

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

interface NotificationPromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnable: () => void;
}

function NotificationPrompt({ open, onOpenChange, onEnable }: NotificationPromptProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Enable Notifications</AlertDialogTitle>
          <AlertDialogDescription>
            Get real-time alerts when orders are ready
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            No thanks
          </Button>
          <Button onClick={onEnable}>Enable</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
