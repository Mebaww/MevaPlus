"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import Menu from "@/components/waiter/menu/Menu";
import OngoingOrders from "@/components/waiter/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import TopBar from "@/components/shared/topbar";
import { Skeleton } from "@/components/ui/skeleton";
import { cacheMenu, getCachedMenu } from "@/lib/cache/MenuCache";

export default function POSDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    categories: [],
    allDishes: [],
    orders: [],
  });

  useEffect(() => {
    async function fetchData() {
      // Try to load cached menu first
      const cached = await getCachedMenu();
      if (cached) {
        setData({
          categories: cached.categories || [],
          allDishes: cached.allDishes || [],
          orders: [],
        });
        setLoading(false);
      }

      try {
        const res = await axios.get("/api/waiter/dishes");
        setData(res.data);
        await cacheMenu(res.data); // Save latest to IndexedDB
        setLoading(false);
      } catch (err) {
        console.warn("Offline: using cached menu", err);
        if (!cached) setLoading(false);
      }
    }

    fetchData();
  }, []);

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
