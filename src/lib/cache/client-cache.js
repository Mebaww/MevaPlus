"use client";

import { get, set, del, createStore } from "idb-keyval";

const isClient = typeof window !== "undefined" && typeof indexedDB !== "undefined";

const tablesStore = isClient ? createStore("pos-cache-tables", "tables") : null;
const menuStore = isClient ? createStore("pos-cache-menu", "menu") : null;
const ongoingStore = isClient ? createStore("pos-cache-OngoingOrders", "ongoingOrders") : null;
const deliveryStore = isClient ? createStore("pos-cache-delivery", "delivery") : null;

const scopedKey = (key, scope) => (scope ? `${scope}:${key}` : key);

export const cache = {
  // Set data with expiration
  set: async (key, data, store, expiresInHours = 24, scope = null) => {
    if (!store) return;
    try {
      const item = {
        data,
        timestamp: Date.now(),
        expires: Date.now() + expiresInHours * 60 * 60 * 1000,
      };
      await set(scopedKey(key, scope), item, store);
    } catch (err) {
      console.error("Cache set error:", err);
    }
  },

  // Get data with expiration check
  get: async (key, store, scope = null) => {
    if (!store) return null;
    try {
      const cacheKey = scopedKey(key, scope);
      const item = await get(cacheKey, store);
      if (!item) return null;

      if (Date.now() > item.expires) {
        await del(cacheKey, store);
        return null;
      }

      return item.data;
    } catch (err) {
      console.error("Cache get error:", err);
      return null;
    }
  },
};

// Specific cache functions for your data types
export const tableCache = {
  set: (data, scope) => cache.set("tables", data, tablesStore, 24, scope),
  get: (scope) => cache.get("tables", tablesStore, scope),
};

export const menuCache = {
  set: (data, scope) => cache.set("menu", data, menuStore, 6, scope),
  get: (scope) => cache.get("menu", menuStore, scope),
};

export const ongoingOrdersCache = {
  set: (data, scope) => cache.set("ongoingOrders", data, ongoingStore, 2, scope),
  get: (scope) => cache.get("ongoingOrders", ongoingStore, scope),
};

export const deliveryCache = {
  set: (data, scope) => cache.set("delivery", data, deliveryStore, 24, scope),
  get: (scope) => cache.get("delivery", deliveryStore, scope),
};

