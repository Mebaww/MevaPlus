"use client";

import { get, set, del, createStore, type UseStore } from "idb-keyval";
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

const initializeOfflineOrdersDB = async (): Promise<void> => {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return;
  getStore();
};

const keyForScope = (scope: number | string | null | undefined): string => {
  if (!scope) throw new Error("A restaurant scope is required for offline orders");
  return `offline-orders:${scope}`;
};

export const offlineOrdersCache = {
  initialize: async (): Promise<void> => {
    await initializeOfflineOrdersDB();
  },

  setOrders: async (
    orders: OfflineOrder[],
    scope: number | string | null | undefined
  ): Promise<void> => {
    const store = getStore();
    if (!store) return;
    try {
      await set(keyForScope(scope), orders, store);
    } catch (error) {
      console.error("Failed to save offline orders:", error);
    }
  },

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

  addOrder: async (
    order: OfflineOrder,
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[]> => {
    const currentOrders = await offlineOrdersCache.getOrders(scope);
    const updatedOrders = [...currentOrders, order];
    await offlineOrdersCache.setOrders(updatedOrders, scope);
    return updatedOrders;
  },

  removeOrder: async (
    offlineId: string,
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[]> => {
    const currentOrders = await offlineOrdersCache.getOrders(scope);
    const updatedOrders = currentOrders.filter(
      (order) => order.offlineId !== offlineId
    );
    await offlineOrdersCache.setOrders(updatedOrders, scope);
    return updatedOrders;
  },

  updateOrder: async (
    offlineId: string,
    updates: Partial<OfflineOrder>,
    scope: number | string | null | undefined
  ): Promise<OfflineOrder[]> => {
    const currentOrders = await offlineOrdersCache.getOrders(scope);
    const updatedOrders = currentOrders.map((order) =>
      order.offlineId === offlineId ? { ...order, ...updates } : order
    );
    await offlineOrdersCache.setOrders(updatedOrders, scope);
    return updatedOrders;
  },
};
