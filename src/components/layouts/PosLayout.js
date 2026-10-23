"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import axios from "axios";
import {
  deliveryCache,
  menuCache,
  ongoingOrdersCache,
  tableCache,
} from "@/lib/cache/client-cache";
import { unwrapApiData } from "@/lib/api-client";

const fetchJson = async (url) => {
  const response = await axios.get(url);
  return unwrapApiData(response.data);
};

export default function PosLayout({ children }) {
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (!restaurantId) return;

    let cancelled = false;

    const preCache = async () => {
      const [menuData, tablesData, deliveryData, ordersData] =
        await Promise.allSettled([
          fetchJson("/api/waiter/dishes"),
          fetchJson("/api/waiter/tables"),
          fetchJson("/api/waiter/delivery"),
          fetchJson("/api/order/get"),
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

      if (ordersData.status === "fulfilled") {
        const orders = ordersData.value.filter(
          (order) => order.status !== "completed" && order.status !== "cancelled"
        );
        await ongoingOrdersCache.set(orders, restaurantId);
      }
    };

    preCache();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  return <div className="min-h-screen bg-background">{children}</div>;
}
