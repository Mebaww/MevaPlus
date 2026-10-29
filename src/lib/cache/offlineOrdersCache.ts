"use client";

import { del, get, update, createStore, type UseStore } from "idb-keyval";
import type { OfflineOrder } from "@/types/cart";

let offlineOrdersStore: UseStore | null = null;

const getStore = (): UseStore | null => {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }
  if (!offlineOrdersStore) {
    try {
      offlineOrdersStore = createStore("pos-offline-orders", "offline-orders");
    } catch {
      return null;
    }
  }
  return offlineOrdersStore;
};

const keyForScope = (scope: number | string | null | undefined): string => {
  if (!scope) throw new Error("A restaurant scope is required for offline orders");
  return `offline-orders:${scope}`;
};

/**
 * Atomic read-modify-write on the queue key.
 *
 * The queue is stored as one array, so a naive `get` → mutate → `set` loses
 * writes whenever a sync removal and an order insertion overlap (which happens
 * routinely: the 30s sync loop runs while the waiter places an order). IndexedDB
 * transactions make `update()` atomic, so both mutations survive.
 */
const mutate = async (
  scope: number | string | null | undefined,
  updater: (orders: OfflineOrder[]) => OfflineOrder[]
): Promise<OfflineOrder[] | null> => {
  const store = getStore();
  if (!store) return null;

  // Captured inside the transaction callback so callers receive exactly what
  // was written, not a second (possibly stale) read.
  let next: OfflineOrder[] = [];

  try {
    await update<OfflineOrder[]>(
      keyForScope(scope),
      (current) => {
        next = updater(Array.isArray(current) ? current : []);
        return next;
      },
      store
    );
    return next;
  } catch (error) {
    console.error("Failed to update offline orders:", error);
    return null;
  }
};

export const offlineOrdersCache = {
  getOrders: async (
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[]> => {
    const store = getStore();
    if (!store) return [];
    try {
      const orders = await get<OfflineOrder[]>(keyForScope(scope), store);
      return Array.isArray(orders) ? orders : [];
    } catch (error) {
      console.error("Failed to get offline orders:", error);
      return [];
    }
  },

  clearOrders: async (
    scope: number | string | null | undefined
  ): Promise<void> => {
    const store = getStore();
    if (!store) return;
    try {
      await del(keyForScope(scope), store);
    } catch (error) {
      console.error("Failed to clear offline orders:", error);
    }
  },

  /**
   * Atomic batch mutation. Use this instead of `getOrders` + `setOrders` so a
   * concurrent insert is never clobbered by a stale snapshot.
   */
  mutateOrders: async (
    scope: number | string | null | undefined,
    updater: (orders: OfflineOrder[]) => OfflineOrder[]
  ): Promise<OfflineOrder[] | null> => mutate(scope, updater),

  /**
   * Inserts or replaces an entry by `offlineId`. Upserting instead of appending
   * makes a double-submit idempotent even before the request reaches the server.
   */
  addOrder: async (
    order: OfflineOrder,
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[] | null> =>
    mutate(scope, (orders) => {
      const withoutExisting = orders.filter(
        (entry) => entry.offlineId !== order.offlineId
      );
      return [...withoutExisting, order];
    }),

  removeOrder: async (
    offlineId: string,
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[] | null> =>
    mutate(scope, (orders) =>
      orders.filter((order) => order.offlineId !== offlineId)
    ),

  updateOrder: async (
    offlineId: string,
    updates: Partial<OfflineOrder>,
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[] | null> =>
    mutate(scope, (orders) =>
      orders.map((order) =>
        order.offlineId === offlineId ? { ...order, ...updates } : order
      )
    ),
};
