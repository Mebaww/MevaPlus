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
import { CloudCheck, CloudOff } from "lucide-react";

export default function POSDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ categories: [], allDishes: [], orders: [] });

  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  //  Fetches both the menu and orders. Used for initial load.
  const fetchData = useCallback(async () => {
    setLoading(true);

    if (!navigator.onLine) {
      const cached = await getCachedMenu();
      setData(cached || { categories: [], allDishes: [], orders: [] });
      setLoading(false);
      return;
    }

    try {
      const [menuRes, ordersRes] = await Promise.all([
        axios.get("/api/waiter/dishes"),
        axios.get(`/api/order/get`), 
      ]);

      const payload = {
        ...menuRes.data,
        orders: ordersRes.data,
      };
      
      setData(payload);
      
      await cacheMenu({
        categories: menuRes.data.categories,
        allDishes: menuRes.data.allDishes,
      });

    } catch (err) {
      console.warn("Failed to fetch fresh data. Displaying cached content.", err);
      const cached = await getCachedMenu();
      setData(cached || { categories: [], allDishes: [], orders: [] });
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  //  Fetches only the orders. Used for real-time updates.
  const fetchOrders = useCallback(async () => {
    if (!navigator.onLine) {
        console.warn("Offline. Cannot fetch fresh orders.");
        return;
    }
    
    try {
      const ordersRes = await axios.get(`/api/order/get`);
      setData(prev => ({ ...prev, orders: ordersRes.data }));
    } catch (err) {
      console.error("Failed to fetch fresh orders.", err);
    }
  }, []);


  //  This useEffect handles initial fetch, network, and socket listeners
  useEffect(() => {
    if (!businessId) return;
    
    fetchData(); // Initial fetch of all data

    function handleOnline() {
      console.log("Network back online, re-fetching all data...");
      fetchData();
    }
    window.addEventListener("online", handleOnline);

    if (socket && isConnected) {
      const onOrderUpdate = (payload) => {
        console.log("Socket event received, re-fetching only orders...");
        //  Call the dedicated function to fetch only orders
        fetchOrders();
      };
      
      socket.on("order-placed", onOrderUpdate);
      socket.on("order-approved", onOrderUpdate);
      socket.on("order-status-update", onOrderUpdate);
      
      return () => {
        window.removeEventListener("online", handleOnline);
        socket.off("order-placed", onOrderUpdate);
        socket.off("order-approved", onOrderUpdate);
        socket.off("order-status-update", onOrderUpdate);
      };
    }

    return () => {
        window.removeEventListener("online", handleOnline);
    }
  }, [fetchData, fetchOrders, businessId, socket, isConnected]);

  if (loading) {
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
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-24 w-full rounded-xl bg-muted/50" />
                <Skeleton className="h-3 w-3/4 bg-muted/50" />
                <Skeleton className="h-3 w-1/2 bg-muted/50" />
              </div>
            ))}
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