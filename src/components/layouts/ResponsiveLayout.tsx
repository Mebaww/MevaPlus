"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useMediaQuery } from "@react-hook/media-query";
import { useSession } from "next-auth/react";
import MobileLayout from "./MobileLayout";
import DesktopLayout from "./DesktopLayout";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import { CloudCheck, CloudOff, RefreshCw } from "lucide-react";
import { MdOutlineCloudSync } from "react-icons/md";
import toast from "react-hot-toast";

// Format time since last sync
function formatTimeSince(date: Date | string | number) {
  const parsedDate = typeof date === "number" ? date : new Date(date).getTime();
  const seconds = Math.floor((Date.now() - parsedDate) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export interface ResponsiveLayoutProps {
  children: React.ReactNode;
}

export default function ResponsiveLayout({ children }: ResponsiveLayoutProps) {
  const [mounted, setMounted] = useState<boolean>(false);
  const [isManualSyncCooldown, setIsManualSyncCooldown] = useState<boolean>(false);
  const [clickFeedback, setClickFeedback] = useState<boolean>(false);
  const isDesktopOrTablet = useMediaQuery("(min-width: 768px)");

  // Get session and restaurant scope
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

  // Use the offline cart store for state and actions
  const ordersQueue = useOfflineCartStore((state) => state.ordersQueue);
  const initialize = useOfflineCartStore((state) => state.initialize);
  const syncAllPendingOrders = useOfflineCartStore(
    (state) => state.syncAllPendingOrders
  );
  const retryDeadLetters = useOfflineCartStore(
    (state) => state.retryDeadLetters
  );
  const isSyncing = useOfflineCartStore((state) => state.isSyncing);
  const lastSyncTime = useOfflineCartStore((state) => state.lastSyncTime);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const syncStats = {
    pending: ordersQueue.filter(
      (order) => order.pendingSync && !order.deadLetter
    ).length,
    deadLetter: ordersQueue.filter((order) => order.deadLetter).length,
    failed: ordersQueue.filter(
      (order) => !order.deadLetter && order.syncAttempts > 0
    ).length,
  };

  /**
   * Syncs only when there is something to send. The store itself dedupes
   * concurrent passes, so overlapping triggers (interval, online event, manual)
   * collapse into one run.
   */
  const syncNow = useCallback(() => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (useOfflineCartStore.getState().getSyncStats().pending === 0) return;

    syncAllPendingOrders().catch((error) => {
      console.error("Auto-sync failed:", error);
    });
  }, [syncAllPendingOrders]);

  // Load the persisted queue once per restaurant. Re-running this on every
  // queue change used to overwrite in-flight sync state with a stale snapshot.
  useEffect(() => {
    if (!restaurantId) return;
    void initialize(restaurantId);
  }, [restaurantId, initialize]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep the schedule stable: depending on `ordersQueue.length` or `isSyncing`
  // here recreated the interval on every sync, which turned into a sync loop.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      window.setTimeout(syncNow, 1500);
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") syncNow();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const initialSyncTimeout = window.setTimeout(syncNow, 1000);
    const syncInterval = window.setInterval(syncNow, 30000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(syncInterval);
      clearTimeout(initialSyncTimeout);
    };
  }, [syncNow]);

  const handleManualSync = async () => {
    if (!isOnline) {
      toast.error("You must be online to sync.");
      return;
    }
    if (isManualSyncCooldown) return;

    setClickFeedback(true);
    setIsManualSyncCooldown(true);

    await syncAllPendingOrders();

    setTimeout(() => {
      setIsManualSyncCooldown(false);
      setClickFeedback(false);
    }, 5000);
  };

  const handleRetryFailed = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!isOnline || isSyncing) return;

    const deadLetters = ordersQueue.filter((o) => o.deadLetter);
    const firstError = deadLetters[0]?.lastError || "Validation error";

    const shouldRetry = window.confirm(
      `${deadLetters.length} order(s) stopped syncing:\n"${firstError}"\n\nClick OK to retry syncing, or Cancel to dismiss these failed orders.`
    );

    if (shouldRetry) {
      const rearmed = await retryDeadLetters();
      if (rearmed > 0) {
        toast.success(`Retrying ${rearmed} order(s)…`);
        await syncAllPendingOrders();
      }
    } else {
      const removeStore = useOfflineCartStore.getState().removeOrder;
      for (const order of deadLetters) {
        await removeStore(order.offlineId);
      }
      toast.success("Failed order(s) dismissed.");
    }
  };

  if (!mounted) return null;

  const StatusIndicator = () => (
    <div
      className={`fixed top-2 right-2 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium z-50
        transition-all bg-card/95 backdrop-blur-sm border shadow-sm cursor-pointer hover:bg-accent
        hover:shadow-md active:scale-95 ${clickFeedback ? "animate-pulse" : ""}`}
      onClick={handleManualSync}
      title={isOnline ? "Click to sync manually" : "Offline - cannot sync"}
    >
      {isSyncing ? (
        <>
          <MdOutlineCloudSync className="w-4 h-4 text-blue-500 animate-spin" />
          <span className="text-blue-600 font-medium">Syncing...</span>
        </>
      ) : isOnline ? (
        <>
          <CloudCheck className="w-4 h-4 text-green-500" />
          <span className="text-green-600 font-medium">Online</span>
        </>
      ) : (
        <>
          <CloudOff className="w-4 h-4 text-red-500" />
          <span className="text-red-600 font-medium">Offline</span>
        </>
      )}

      {syncStats.pending > 0 && (
        <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium text-[11px] border border-amber-200">
          {syncStats.pending} pending
        </span>
      )}

      {syncStats.deadLetter > 0 && (
        <button
          type="button"
          onClick={handleRetryFailed}
          disabled={!isOnline || isSyncing}
          title="Click to retry orders that stopped syncing"
          className="px-1.5 py-0.5 rounded-full bg-red-100 text-red-800 font-medium text-[11px] border border-red-200 hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {syncStats.deadLetter} failed · retry
        </button>
      )}

      {syncStats.failed > 0 && (
        <span className="px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 font-medium text-[11px] border border-orange-200">
          retrying {syncStats.failed}
        </span>
      )}

      {lastSyncTime && (
        <span className="text-muted-foreground text-[11px] ml-1 hidden sm:block">
          {formatTimeSince(lastSyncTime)}
        </span>
      )}

      {isOnline && !isSyncing && syncStats.pending > 0 && (
        <RefreshCw className="w-3 h-3 text-muted-foreground" />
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
