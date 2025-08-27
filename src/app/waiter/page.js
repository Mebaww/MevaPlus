"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Menu from "@/components/waiter/menu/Menu";
import OngoingOrders from "@/components/waiter/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import TopBar from "@/components/shared/topbar";
import { Skeleton } from "@/components/ui/skeleton";
import { cacheMenu, getCachedMenu } from "@/lib/cache/MenuCache";
import { CloudCheck, CloudOff } from "lucide-react";

export default function POSDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ categories: [], allDishes: [], orders: [] });

  async function fetchData() {
    setLoading(true);

    if (!navigator.onLine) {
      // 🟢 Case 1: Strictly offline. Serve cache if available.
      const cached = await getCachedMenu();
      setData(cached || { categories: [], allDishes: [], orders: [] });
      setLoading(false);
      return;
    }

    // 🟡 Case 2: Online or just came online. Attempt network fetch first.
    try {
      const res = await axios.get("/api/waiter/dishes");
      setData(res.data);
      await cacheMenu(res.data);
    } catch (err) {
      // 🔴 Case 3: Online but network request failed (e.g., slow or server error).
      // Fallback to cache for a smoother user experience, but warn the user.
      console.warn("Failed to fetch fresh data. Displaying cached content.", err);
      const cached = await getCachedMenu();
      setData(cached || { categories: [], allDishes: [], orders: [] });
      // You could add a toast or a banner here to inform the user
    } finally {
      // This is the key: loading is set to false only after the entire process is done
      setLoading(false);
    }
  }

  useEffect(() => {
    // ➡️ Initial fetch when the component mounts
    fetchData();

    function handleOnline() {
      // ➡️ When the browser detects it's back online, call fetchData again
      console.log("Network back online, re-fetching data...");
      fetchData();
    }

    // ➡️ No need for a separate handleOffline, as fetchData handles offline logic itself
    window.addEventListener("online", handleOnline);
    
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []); // The empty dependency array ensures this effect runs only once on mount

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