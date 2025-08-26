"use client"
import { useEffect } from "react";
import { useCartStore } from "./cart";

export function useCartOfflineSync() {
  const syncOrders = useCartStore((state) => state.syncOrders);

  useEffect(() => {
    const handleOnline = () => {
      syncOrders();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [syncOrders]);
}
