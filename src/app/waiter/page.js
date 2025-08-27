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

export default function POSDashboard() {
  const { data: session, status } = useSession();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ categories: [], allDishes: [], orders: [] });

  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  // API first fetch
  const fetchData = useCallback(async () => {
    setLoading(true);

    try {
      const [menuRes, ordersRes] = await Promise.all([
        axios.get("/api/waiter/dishes"),
        axios.get(`/api/order/get`),
      ]);
      const payload = { ...menuRes.data, orders: ordersRes.data };
      setData(payload);

      // update cache in background
      await cacheMenu({
        categories: menuRes.data.categories,
        allDishes: menuRes.data.allDishes,
      });
    } catch (err) {
      console.warn("API failed, trying cache...", err);
      const cached = await getCachedMenu();
      setData(cached || { categories: [], allDishes: [], orders: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  // Only orders
  const fetchOrders = useCallback(async () => {
    try {
      const res = await axios.get(`/api/order/get`);
      setData(prev => ({ ...prev, orders: res.data }));
    } catch (err) {
      console.error("Failed to fetch orders", err);
    }
  }, []);

  // Initial load after session
  useEffect(() => {
    if (status === "authenticated" && businessId) {
      fetchData();

      const handleOnline = () => fetchData();
      window.addEventListener("online", handleOnline);

      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, businessId, fetchData]);

  // Socket events
  useEffect(() => {
    if (socket && isConnected) {
      const onOrderUpdate = () => fetchOrders();

      socket.on("order-placed", onOrderUpdate);
      socket.on("order-approved", onOrderUpdate);
      socket.on("order-status-update", onOrderUpdate);

      return () => {
        socket.off("order-placed", onOrderUpdate);
        socket.off("order-approved", onOrderUpdate);
        socket.off("order-status-update", onOrderUpdate);
      };
    }
  }, [socket, isConnected, fetchOrders]);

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
    <ResponsiveLayout>
      <TopBar />
      <OngoingOrders orders={data.orders} />
      <Menu categories={data.categories} allDishes={data.allDishes} />
    </ResponsiveLayout>
  );
}
