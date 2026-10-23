import { del, get, set, createStore } from 'idb-keyval';

// Dummy no-op storage for SSR to prevent Node.js crashes or warnings
const serverStorage = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

export const createIDBStorage = () => {
  if (typeof window === 'undefined') {
    return serverStorage;
  }

  if (!isIDBSupported()) {
    return createFallbackStorage();
  }

  // Main cart store
  const cartStore = createStore('cart-db', 'cart-store');
  // Dedicated store for offline orders
  const offlineStore = createStore('offline-db', 'offline-store');

  return {
    getItem: async (name) => {
      try {
        const store = name === 'offline-cart-storage' ? offlineStore : cartStore;
        const value = await get(name, store);
        return value || null;
      } catch (error) {
        console.error('IDB get error:', error);
        return null;
      }
    },
    
    setItem: async (name, value) => {
      try {
        const store = name === 'offline-cart-storage' ? offlineStore : cartStore;
        await set(name, value, store);
      } catch (error) {
        console.error('IDB set error:', error);
      }
    },
    
    removeItem: async (name) => {
      try {
        const store = name === 'offline-cart-storage' ? offlineStore : cartStore;
        await del(name, store);
      } catch (error) {
        console.error('IDB remove error:', error);
      }
    },
  };
};

/**
 * Simple utility to check if IndexedDB is supported
 */
const isIDBSupported = () => {
  return typeof window !== 'undefined' && 
         'indexedDB' in window &&
         typeof indexedDB !== 'undefined';
};

const createFallbackStorage = () => {
  if (typeof window === 'undefined') {
    return serverStorage;
  }

  return {
    getItem: (name) => {
      try {
        const item = localStorage.getItem(name);
        return item ? JSON.parse(item) : null;
      } catch (error) {
        console.error('LocalStorage get error:', error);
        return null;
      }
    },
    
    setItem: (name, value) => {
      try {
        localStorage.setItem(name, JSON.stringify(value));
      } catch (error) {
        console.error('LocalStorage set error:', error);
      }
    },
    
    removeItem: (name) => {
      try {
        localStorage.removeItem(name);
      } catch (error) {
        console.error('LocalStorage remove error:', error);
      }
    },
  };
};