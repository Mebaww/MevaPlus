"use client";

import { get, set, del, createStore } from "idb-keyval";

let offlineOrdersStore = null;

const getStore = () => {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }
  if (!offlineOrdersStore) {
    offlineOrdersStore = createStore("pos-offline-orders", "offline-orders");
  }
  return offlineOrdersStore;
};

const initializeOfflineOrdersDB = async () => {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return;
  getStore();
};

const keyForScope = (scope) => {
  if (!scope) throw new Error("A restaurant scope is required for offline orders");
  return `offline-orders:${scope}`;
};

export const offlineOrdersCache = {
  initialize: async () => {
    await initializeOfflineOrdersDB();
  },

  // Save offline orders
  setOrders: async (orders, scope) => {
    const store = getStore();
    if (!store) return;
    try {
      await set(keyForScope(scope), orders, store);
    } catch (error) {
      console.error("Failed to save offline orders:", error);
    }
  },

  // Get offline orders with proper error handling
  getOrders: async (scope) => {
    const store = getStore();
    if (!store) return [];
    try {
      const orders = await get(keyForScope(scope), store);
      return orders || [];
    } catch (error) {
      console.error("Failed to get offline orders:", error);
      return [];
    }
  },

  // Clear all offline orders
  clearOrders: async (scope) => {
    const store = getStore();
    if (!store) return;
    try {
      await del(keyForScope(scope), store);
    } catch (error) {
      console.error("Failed to clear offline orders:", error);
    }
  },

  // Add single order
  addOrder: async (order, scope) => {
    const currentOrders = await offlineOrdersCache.getOrders(scope);
    const updatedOrders = [...currentOrders, order];
    await offlineOrdersCache.setOrders(updatedOrders, scope);
    return updatedOrders;
  },

  // Remove single order
  removeOrder: async (offlineId, scope) => {
    const currentOrders = await offlineOrdersCache.getOrders(scope);
    const updatedOrders = currentOrders.filter(
      (order) => order.offlineId !== offlineId
    );
    await offlineOrdersCache.setOrders(updatedOrders, scope);
    return updatedOrders;
  },

  // Update order
  updateOrder: async (offlineId, updates, scope) => {
    const currentOrders = await offlineOrdersCache.getOrders(scope);
    const updatedOrders = currentOrders.map((order) =>
      order.offlineId === offlineId ? { ...order, ...updates } : order
    );
    await offlineOrdersCache.setOrders(updatedOrders, scope);
    return updatedOrders;
  },
};