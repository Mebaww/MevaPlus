"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useMediaQuery } from "@react-hook/media-query";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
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

  // Get session, restaurantId, socket, and connection status
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  // Use the offline cart store for state and actions
  const ordersQueue = useOfflineCartStore((state) => state.ordersQueue);
  const initialize = useOfflineCartStore((state) => state.initialize);
  const getSyncStats = useOfflineCartStore((state) => state.getSyncStats);
  const syncAllPendingOrders = useOfflineCartStore((state) => state.syncAllPendingOrders);
  const isSyncing = useOfflineCartStore((state) => state.isSyncing);
  const lastSyncTime = useOfflineCartStore((state) => state.lastSyncTime);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const syncIntervalRef = useRef<NodeJS.Timeout | number | undefined>(undefined);

  // Use a callback to prevent recreating the handler on every render
  const handleSyncAttempt = useCallback(() => {
    if (ordersQueue.length > 0 && !isSyncing && isOnline) {
      syncAllPendingOrders().catch((error) => {
        console.error("Auto-sync failed:", error);
      });
    }
  }, [ordersQueue.length, isSyncing, isOnline, syncAllPendingOrders]);

  // Initial and network-change related effects
  useEffect(() => {
    setMounted(true);
    if (restaurantId) {
      initialize(restaurantId);
    }

    const handleOnline = () => {
      setIsOnline(true);
      setTimeout(() => handleSyncAttempt(), 2000);
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    // Clear any existing intervals to prevent duplication
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current as NodeJS.Timeout);
    }

    if (isOnline) {
      syncIntervalRef.current = setInterval(() => handleSyncAttempt(), 30000);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial sync
    const initialSyncTimeout = setTimeout(() => {
      handleSyncAttempt();
    }, 1000);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current as NodeJS.Timeout);
      }
      clearTimeout(initialSyncTimeout);
    };
  }, [isOnline, ordersQueue.length, isSyncing, initialize, handleSyncAttempt, restaurantId]);

  useEffect(() => {
    if (socket && restaurantId) {
      useOfflineCartStore.getState().setSocket(socket, restaurantId);
    }
  }, [socket, restaurantId]);

  const handleManualSync = async () => {
    if (!isOnline || isManualSyncCooldown) {
      if (!isOnline) toast.error("You must be online to sync.");
      return;
    }

    setClickFeedback(true);
    setIsManualSyncCooldown(true);

    await syncAllPendingOrders();

    setTimeout(() => {
      setIsManualSyncCooldown(false);
      setClickFeedback(false);
    }, 5000);
  };

  if (!mounted) return null;

  const syncStats = getSyncStats();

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

      {syncStats.failed > 0 && (
        <span className="px-1.5 py-0.5 rounded-full bg-red-100 text-red-800 font-medium text-[11px] border border-red-200">
          {syncStats.failed} failed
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
