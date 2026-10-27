"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import {
  deliveryCache,
  menuCache,
  tableCache,
} from "@/lib/cache/client-cache";
import { api } from "@/lib/api-client";
import type { MenuResponse, TablesResponse } from "@/types/api-contracts";

export default function PosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = useSession();
  const sessionRestaurantId = session?.user?.restaurantId;
  const restaurantId =
    sessionRestaurantId ??
    (typeof window !== "undefined"
      ? Number(localStorage.getItem("mevaplus:active-restaurant-id")) || null
      : null);

  useEffect(() => {
    if (sessionRestaurantId && typeof window !== "undefined") {
      localStorage.setItem("mevaplus:active-restaurant-id", String(sessionRestaurantId));
    }
  }, [sessionRestaurantId]);

  useEffect(() => {
    if (!restaurantId) return;

    let cancelled = false;

    const preCache = async () => {
      const [menuData, tablesData, deliveryData] = await Promise.allSettled([
        api.get<MenuResponse>("/api/waiter/dishes"),
        api.get<TablesResponse>("/api/waiter/tables"),
        api.get<MenuResponse>("/api/waiter/delivery"),
      ]);

      if (cancelled) return;

      if (menuData.status === "fulfilled") {
        await menuCache.set(menuData.value, restaurantId);
      }

      if (tablesData.status === "fulfilled") {
        await tableCache.set(tablesData.value, restaurantId);
      }

      if (deliveryData.status === "fulfilled") {
        await deliveryCache.set(deliveryData.value, restaurantId);
      }
    };

    preCache();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  return <div className="min-h-screen bg-background">{children}</div>;
}
