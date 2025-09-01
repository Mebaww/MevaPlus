"use client";

import { useEffect, useState, useCallback } from "react";
import { useMediaQuery } from "@react-hook/media-query";
import MobileLayout from "./MobileLayout";
import DesktopLayout from "./DesktopLayout";
import { useCartStore } from "@/lib/store/cart";
import { CloudCheck, CloudOff } from "lucide-react";
import { MdCloudSync } from "react-icons/md";

export default function ResponsiveLayout({ children }) {
 const [mounted, setMounted] = useState(false);
 const [isSyncing, setIsSyncing] = useState(false);
 const [lastSyncTime, setLastSyncTime] = useState(null);
 const isDesktopOrTablet = useMediaQuery("(min-width: 768px)");
 const syncOrders = useCartStore((state) => state.syncOrders);
 const ordersQueue = useCartStore((state) => state.ordersQueue);

 const [isOnline, setIsOnline] = useState(
  typeof navigator !== "undefined" ? navigator.onLine : true
 );

 const syncWithRetry = useCallback(
  async (retries = 3) => {
   if (!isOnline) return;

   setIsSyncing(true);
   for (let attempt = 1; attempt <= retries; attempt++) {
    try {
     await syncOrders();
     setLastSyncTime(new Date());
     return; // Success, exit
    } catch (error) {
     console.error(`Sync attempt ${attempt} failed:`, error);
     if (attempt === retries) throw error;
     await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
   }
  },
  [isOnline, syncOrders]
 );

 useEffect(() => {
  setMounted(true);

  const handleOnline = () => {
   setIsOnline(true);
   syncWithRetry();
  };

  const handleOffline = () => {
   setIsOnline(false);
   setIsSyncing(false);
  };

  const handleVisibilityChange = () => {
   if (document.visibilityState === 'visible' && ordersQueue.length > 0) {
    syncWithRetry();
   }
  };

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  if (navigator.onLine && ordersQueue.length > 0) {
   syncWithRetry();
  }

  return () => {
   window.removeEventListener("online", handleOnline);
   window.removeEventListener("offline", handleOffline);
   document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
 }, [ordersQueue.length, syncWithRetry]);

 const handleManualSync = async () => {
  if (!isOnline) return;
  await syncWithRetry();
 };

 if (!mounted) return null;

 const StatusIndicator = () => (
  <div
   className="fixed top-2 right-2 flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium z-50
   transition-colors bg-card border shadow-sm cursor-pointer hover:bg-accent"
   onClick={handleManualSync}
   title={isOnline ? "Click to sync manually" : "Offline - cannot sync"}
  >
   {isSyncing ? (
    <>
     <MdCloudSync className="w-4 h-4 text-blue-500 animate-spin" />
     <span className="text-blue-600">Syncing...</span>
    </>
   ) : isOnline ? (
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

   {lastSyncTime && (
    <span className="text-muted-foreground text-xs ml-1">
     {formatTimeSince(lastSyncTime)}
    </span>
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

function formatTimeSince(date) {
 const seconds = Math.floor((new Date() - date) / 1000);
 if (seconds < 60) return `${seconds}s ago`;
 if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
 return `${Math.floor(seconds / 3600)}h ago`;
}