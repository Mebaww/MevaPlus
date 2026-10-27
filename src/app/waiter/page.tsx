"use client";

import React, { useEffect, useState, useCallback } from "react";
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
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  MenuResponse,
  OrderListResponse,
  ServeOrderResponse,
} from "@/types/api-contracts";
import type { OrderEventPayload, VisitPayload } from "@/types/socket";
import { Category, Dish, OrderStatus, OrderSummary } from "@/types/pos";
import { useOfflineCartStore } from "@/lib/store/offlineCart";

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
  const sessionRestaurantId = session?.user?.restaurantId;
  const restaurantId =
    sessionRestaurantId ??
    (typeof window !== "undefined"
      ? Number(localStorage.getItem("mevaplus:active-restaurant-id")) || null
      : null);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<WaiterDataState>({
    categories: [],
    allDishes: [],
    ongoingOrders: [],
    completedOrders: [],
  });
  const [showNotificationPrompt, setShowNotificationPrompt] = useState(false);

  const { socket, isConnected, connectionEpoch } = useSocket(restaurantId);
  const offlineOrders = useOfflineCartStore((s) => s.ordersQueue);

  useEffect(() => {
    if (sessionRestaurantId && typeof window !== "undefined") {
      localStorage.setItem("mevaplus:active-restaurant-id", String(sessionRestaurantId));
    }
  }, [sessionRestaurantId]);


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
  const fetchData = useCallback(async (options?: { silent?: boolean }) => {
    if (!restaurantId) return;
    if (!options?.silent) setLoading(true);
    try {
      // Try cache first on the initial load. A silent reconnect refetch must
      // not overwrite live state with a stale cached snapshot.
      if (!options?.silent) {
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
      }

      // Fetch fresh data if online
      if (typeof navigator !== "undefined" && navigator.onLine) {
        const [menuData, orders] = await Promise.all([
          api.get<MenuResponse>("/api/waiter/dishes"),
          api.get<OrderListResponse>("/api/order/get"),
        ]);

        const { ongoing, completed } = filterOrders(orders || []);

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
      if (!options?.silent) setLoading(false);
    }
  }, [restaurantId]);

  // Socket event handlers
  const handleNewOrder = useCallback(
    (payload: OrderEventPayload) => {
      const newOrder = payload?.order;
      if (!newOrder) return;

      setData((prev) => ({
        ...prev,
        ongoingOrders: sortOrders([
          ...prev.ongoingOrders.filter((order) => order.id !== newOrder.id),
          newOrder,
        ]),
      }));

      if (restaurantId) {
        menuCache.get(restaurantId).then((cached) => {
          const cachedMenu = cached as CachedMenuData | null;
          if (cachedMenu) {
            const cachedOrders = cachedMenu.orders || [];
            const nextOrders = cachedOrders.some((order) => order.id === newOrder.id)
              ? cachedOrders.map((order) =>
                  order.id === newOrder.id ? newOrder : order
                )
              : [...cachedOrders, newOrder];

            menuCache.set(
              {
                ...cachedMenu,
                orders: nextOrders,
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
    (payload: OrderEventPayload) => {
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
            completedOrders: [
              ...prev.completedOrders.filter(
                (order) => order.id !== updatedOrder.id
              ),
              updatedOrder,
            ],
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
        await api.patch<ServeOrderResponse>(`/api/order/serve/${orderId}`);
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
    [data.ongoingOrders, updateCacheWithOrder]
  );

  const handleVisitClosed = useCallback(
    async (payload: VisitPayload) => {
      const visitId = payload?.visit?.id;
      if (!visitId) return;

      setData((prev) => ({
        ...prev,
        ongoingOrders: prev.ongoingOrders.filter(
          (order) => order.visitId !== visitId
        ),
        completedOrders: prev.completedOrders.filter(
          (order) => order.visitId !== visitId
        ),
      }));

      if (!restaurantId) return;
      const cached = (await menuCache.get(restaurantId)) as CachedMenuData | null;
      if (!cached) return;

      await menuCache.set(
        {
          ...cached,
          orders: (cached.orders || []).filter(
            (order) => order.visitId !== visitId
          ),
        },
        restaurantId
      );
    },
    [restaurantId]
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

  // Reconnecting means events may have been missed; resynchronise quietly.
  useEffect(() => {
    if (connectionEpoch > 0) {
      void fetchData({ silent: true });
    }
  }, [connectionEpoch, fetchData]);

  useEffect(() => {
    if (socket && isConnected) {
      socket.on("order-placed", handleNewOrder);
      socket.on("order-status-update", handleStatusUpdate);
      socket.on("order-served", handleStatusUpdate);
      socket.on("order-cancelled", handleStatusUpdate);
      socket.on("visit-closed", handleVisitClosed);

      return () => {
        socket.off("order-placed", handleNewOrder);
        socket.off("order-status-update", handleStatusUpdate);
        socket.off("order-served", handleStatusUpdate);
        socket.off("order-cancelled", handleStatusUpdate);
        socket.off("visit-closed", handleVisitClosed);
      };
    }
  }, [
    socket,
    isConnected,
    handleNewOrder,
    handleStatusUpdate,
    handleVisitClosed,
  ]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      setShowNotificationPrompt(true);
    }
  }, []);

  const combinedOngoingOrders = React.useMemo(() => {
    const queuedOrders = (offlineOrders || []).map((order, index) => ({
      id: -(index + 1),
      createdAt: order.createdAt,
      status: (order.status as OrderStatus) || "ordered",
      type: order.type,
      guests: order.guests ?? 0,
      userId: Number(order.userId ?? 0),
      restaurantId: order.restaurantId ?? 0,
      total: order.total,
      tableId: order.tableId ?? null,
      pendingSync: true,
      offline: true,
      offlineId: order.offlineId,
      items: order.items.map((item, itemIdx) => ({
        id: `offline-item-${itemIdx}`,
        dishId: typeof item.dishId === "number" ? item.dishId : undefined,
        name: item.name,
        quantity: item.quantity,
        basePrice: item.basePrice,
        addOnsTotal: item.addOnsTotal,
        totalPrice: item.totalPrice,
        addOns: [],
        modifierSelections: [],
      })),
    }));

    return [...queuedOrders, ...data.ongoingOrders];
  }, [offlineOrders, data.ongoingOrders]);

  if (loading || status === "loading") {
    return <LoadingSkeleton />;
  }

  return (
    <ResponsiveLayout>
      <TopBar />
      <OngoingOrders orders={combinedOngoingOrders} onServe={serveOrder} />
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
