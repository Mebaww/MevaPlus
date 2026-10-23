import { del, get, set, createStore, type UseStore } from "idb-keyval";
import type { PersistStorage, StorageValue } from "zustand/middleware";

const isIDBSupported = (): boolean => {
  return (
    typeof window !== "undefined" &&
    "indexedDB" in window &&
    typeof indexedDB !== "undefined"
  );
};

const createFallbackStorage = <T>(): PersistStorage<T> => {
  if (typeof window === "undefined") {
    return {
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
    };
  }

  return {
    getItem: (name: string): StorageValue<T> | null => {
      try {
        const item = localStorage.getItem(name);
        return item ? (JSON.parse(item) as StorageValue<T>) : null;
      } catch (error) {
        console.error("LocalStorage get error:", error);
        return null;
      }
    },

    setItem: (name: string, value: StorageValue<T>): void => {
      try {
        localStorage.setItem(name, JSON.stringify(value));
      } catch (error) {
        console.error("LocalStorage set error:", error);
      }
    },

    removeItem: (name: string): void => {
      try {
        localStorage.removeItem(name);
      } catch (error) {
        console.error("LocalStorage remove error:", error);
      }
    },
  };
};

export const createIDBStorage = <T>(): PersistStorage<T> => {
  if (typeof window === "undefined") {
    return {
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
    };
  }

  if (!isIDBSupported()) {
    return createFallbackStorage<T>();
  }

  let cartStore: UseStore | undefined;
  let offlineStore: UseStore | undefined;

  try {
    cartStore = createStore("cart-db", "cart-store");
    offlineStore = createStore("offline-db", "offline-store");
  } catch (error) {
    console.error("Failed to initialize IndexedDB store:", error);
    return createFallbackStorage<T>();
  }

  return {
    getItem: async (name: string): Promise<StorageValue<T> | null> => {
      try {
        const store = name === "offline-cart-storage" ? offlineStore : cartStore;
        const value = await get<StorageValue<T>>(name, store);
        return value ?? null;
      } catch (error) {
        console.error("IDB get error:", error);
        return null;
      }
    },

    setItem: async (name: string, value: StorageValue<T>): Promise<void> => {
      try {
        const store = name === "offline-cart-storage" ? offlineStore : cartStore;
        await set(name, value, store);
      } catch (error) {
        console.error("IDB set error:", error);
      }
    },

    removeItem: async (name: string): Promise<void> => {
      try {
        const store = name === "offline-cart-storage" ? offlineStore : cartStore;
        await del(name, store);
      } catch (error) {
        console.error("IDB remove error:", error);
      }
    },
  };
};
