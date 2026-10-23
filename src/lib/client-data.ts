"use client";

import { clear, createStore } from "idb-keyval";
import { useCartStore } from "@/lib/store/cart";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import { resetSocketSession } from "@/hooks/use-socket";

const IDB_STORES: Array<[string, string]> = [
  ["pos-cache-tables", "tables"],
  ["pos-cache-menu", "menu"],
  ["pos-cache-OngoingOrders", "ongoingOrders"],
  ["pos-cache-delivery", "delivery"],
  ["pos-offline-orders", "offline-orders"],
  ["cart-db", "cart-store"],
  ["offline-db", "offline-store"],
];

const LOCAL_STORAGE_KEYS = ["cart-storage", "offline-cart-storage"];

export async function clearClientData(): Promise<void> {
  if (typeof window === "undefined") return;

  // 1. Reset live in-memory Zustand state to prevent cross-tenant data retention
  try {
    useCartStore.getState().clearCart();
    useCartStore.getState().clearSelectedTable();
  } catch {
    // Ignore in-memory reset errors
  }

  try {
    await useOfflineCartStore.getState().clearQueue();
  } catch {
    // Ignore in-memory reset errors
  }

  // 2. Disconnect and reset active WebSocket connection and cached tokens
  try {
    resetSocketSession();
  } catch {
    // Ignore socket reset errors
  }

  // 3. Clear service worker caches
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_CACHES" });
  } catch {
    // Service worker may not be available.
  }

  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    // Cache API may be unavailable or blocked.
  }

  // 4. Clear IndexedDB persistent stores
  await Promise.all(
    IDB_STORES.map(async ([db, storeName]) => {
      try {
        await clear(createStore(db, storeName));
      } catch {
        // Ignore missing stores/databases.
      }
    })
  );

  // 5. Clear localStorage
  try {
    for (const key of LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage may be blocked.
  }
}
