"use client";

import { get, set, del, createStore, type UseStore } from "idb-keyval";

const isClient =
  typeof window !== "undefined" && typeof indexedDB !== "undefined";

const createNamedStore = (dbName: string, storeName: string): UseStore | null => {
  if (!isClient) return null;
  try {
    return createStore(dbName, storeName);
  } catch {
    return null;
  }
};

const tablesStore = createNamedStore("pos-cache-tables", "tables");
const menuStore = createNamedStore("pos-cache-menu", "menu");
const ongoingStore = createNamedStore("pos-cache-OngoingOrders", "ongoingOrders");
const deliveryStore = createNamedStore("pos-cache-delivery", "delivery");

const scopedKey = (key: string, scope: number | string | null | undefined): string =>
  scope ? `${scope}:${key}` : key;

type CacheEntry<T> = {
  data: T;
  timestamp: number;
  expires: number;
};

export const cache = {
  // Set data with expiration
  set: async <T>(
    key: string,
    data: T,
    store: UseStore | null,
    expiresInHours = 24,
    scope: number | string | null | undefined = null
  ): Promise<void> => {
    if (!store) return;
    try {
      const item: CacheEntry<T> = {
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
  get: async <T>(
    key: string,
    store: UseStore | null,
    scope: number | string | null | undefined = null
  ): Promise<T | null> => {
    if (!store) return null;
    try {
      const cacheKey = scopedKey(key, scope);
      const item = await get<CacheEntry<T>>(cacheKey, store);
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

// Specific cache functions for data types
export const tableCache = {
  set: <T>(data: T, scope?: number | string | null) =>
    cache.set<T>("tables", data, tablesStore, 24, scope),
  get: <T>(scope?: number | string | null): Promise<T | null> =>
    cache.get<T>("tables", tablesStore, scope),
};

export const menuCache = {
  set: <T>(data: T, scope?: number | string | null) =>
    cache.set<T>("menu", data, menuStore, 6, scope),
  get: <T>(scope?: number | string | null): Promise<T | null> =>
    cache.get<T>("menu", menuStore, scope),
};

export const ongoingOrdersCache = {
  set: <T>(data: T, scope?: number | string | null) =>
    cache.set<T>("ongoingOrders", data, ongoingStore, 2, scope),
  get: <T>(scope?: number | string | null): Promise<T | null> =>
    cache.get<T>("ongoingOrders", ongoingStore, scope),
};

export const deliveryCache = {
  set: <T>(data: T, scope?: number | string | null) =>
    cache.set<T>("delivery", data, deliveryStore, 24, scope),
  get: <T>(scope?: number | string | null): Promise<T | null> =>
    cache.get<T>("delivery", deliveryStore, scope),
};
