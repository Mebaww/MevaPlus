"use client";

import { useEffect, useState } from "react";
import { useMediaQuery } from "@react-hook/media-query";
import MobileLayout from "./MobileLayout";
import DesktopLayout from "./DesktopLayout";
import { useCartStore } from "@/lib/store/cart";
import { CloudCheck, CloudOff } from "lucide-react";

export default function ResponsiveLayout({ children }) {
  const [mounted, setMounted] = useState(false);
  const isDesktopOrTablet = useMediaQuery("(min-width: 768px)");

  const syncOrders = useCartStore((state) => state.syncOrders);
  const ordersQueue = useCartStore((state) => state.ordersQueue);

  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    setMounted(true);

    const handleOnline = () => {
      setIsOnline(true);
      console.log("Back online, syncing orders...");
      syncOrders();
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial sync if online
    if (navigator.onLine) {
      syncOrders();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncOrders]);

  if (!mounted) return null;

  const StatusIndicator = () => (
    <div className="fixed top-2 right-2 flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium z-50
      transition-colors
      bg-card border shadow-sm
      ">
      {isOnline ? (
        <>
          <CloudCheck className="w-4 h-4 text-green-500" />
          <span className="text-green-600">Online</span>
          {ordersQueue.length > 0 && (
            <span className="ml-1 text-yellow-600">
              ({ordersQueue.length} pending)
            </span>
          )}
        </>
      ) : (
        <>
          <CloudOff className="w-4 h-4 text-red-500" />
          <span className="text-red-600">Offline</span>
          {ordersQueue.length > 0 && (
            <span className="ml-1 text-yellow-600">
              ({ordersQueue.length} queued)
            </span>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      <StatusIndicator />
      {isDesktopOrTablet ? (
        <DesktopLayout>{children}</DesktopLayout>
      ) : (
        <MobileLayout>{children}</MobileLayout>
      )}
    </>
  );
}
