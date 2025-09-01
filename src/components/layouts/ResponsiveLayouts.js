"use client";

import { useEffect, useState, useCallback } from "react";
import { useMediaQuery } from "@react-hook/media-query";
import MobileLayout from "./MobileLayout";
import DesktopLayout from "./DesktopLayout";
import { useCartStore } from "@/lib/store/cart";
import { CloudCheck, CloudOff, CloudSync } from "lucide-react";

export default function ResponsiveLayout({ children }) {
  const [mounted, setMounted] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const isDesktopOrTablet = useMediaQuery("(min-width: 768px)");

  const syncOrders = useCartStore((state) => state.syncOrders);
  const ordersQueue = useCartStore((state) => state.ordersQueue);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  // Detect iOS
  useEffect(() => {
    setMounted(true);
    setIsIOS(/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream);
  }, []);

  // iOS-specific: Prevent freezes with heartbeat
  useEffect(() => {
    if (!isIOS) return;

    const heartbeat = setInterval(() => {
      // Keep the service worker alive
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'heartbeat' });
      }
    }, 30000); // Every 30 seconds

    return () => clearInterval(heartbeat);
  }, [isIOS]);

  const syncWithRetry = useCallback(
    async (retries = 3) => {
      if (!isOnline) return;

      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          setIsSyncing(true);
          await syncOrders();
          break; // Success, exit the loop
        } catch (error) {
          console.error(`Sync attempt ${attempt} failed:`, error);
          if (attempt === retries) throw error;
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        } finally {
          setIsSyncing(false);
        }
      }
    },
    [isOnline, syncOrders]
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (ordersQueue.length > 0) {
        syncWithRetry();
      }
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // iOS: Clean service worker cache periodically
    const cleanupInterval = setInterval(() => {
      if (isIOS && 'caches' in window) {
        caches.keys().then((cacheNames) => {
          cacheNames.forEach((cacheName) => {
            if (cacheName.includes('critical-pages')) {
              caches.delete(cacheName);
            }
          });
        });
      }
    }, 3600000); // Every hour

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(cleanupInterval);
    };
  }, [isIOS, ordersQueue.length, syncWithRetry]);

  if (!mounted) return null;

  const StatusIndicator = () => (
    <div className="fixed top-2 right-2 flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium z-50
      transition-colors bg-card border shadow-sm">
      {/* ... your status indicator code ... */}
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