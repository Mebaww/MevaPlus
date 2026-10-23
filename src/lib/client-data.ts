"use client";

import { clear, createStore } from "idb-keyval";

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

  await Promise.all(
    IDB_STORES.map(async ([db, storeName]) => {
      try {
        await clear(createStore(db, storeName));
      } catch {
        // Ignore missing stores/databases.
      }
    })
  );

  try {
    for (const key of LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage may be blocked.
  }
}
