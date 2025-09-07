import { del, get, set, createStore } from 'idb-keyval';

export const createIDBStorage = () => {
  // Main cart store
  const cartStore = createStore('cart-db', 'cart-store');
  // Dedicated store for offline orders
  const offlineStore = createStore('offline-db', 'offline-store');

  return {
    getItem: async (name) => {
      try {
        // Use the correct store based on the name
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
        // Use the correct store based on the name
        const store = name === 'offline-cart-storage' ? offlineStore : cartStore;
        await set(name, value, store);
      } catch (error) {
        console.error('IDB set error:', error);
      }
    },
    
    removeItem: async (name) => {
      try {
        // Use the correct store based on the name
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
export const isIDBSupported = () => {
  return typeof window !== 'undefined' && 
         'indexedDB' in window &&
         typeof indexedDB !== 'undefined';
};

/**
 * Fallback to localStorage if IndexedDB is not supported
 */
export const createFallbackStorage = () => {
  return {
    getItem: (name) => {
      try {
        if (typeof window === 'undefined') return null;
        const item = localStorage.getItem(name);
        return item ? JSON.parse(item) : null;
      } catch (error) {
        console.error('LocalStorage get error:', error);
        return null;
      }
    },
    
    setItem: (name, value) => {
      try {
        if (typeof window === 'undefined') return;
        localStorage.setItem(name, JSON.stringify(value));
      } catch (error) {
        console.error('LocalStorage set error:', error);
      }
    },
    
    removeItem: (name) => {
      try {
        if (typeof window === 'undefined') return;
        localStorage.removeItem(name);
      } catch (error) {
        console.error('LocalStorage remove error:', error);
      }
    },
  };
};

/**
 * Main export - automatically chooses between IDB and localStorage
 */
export const getStorage = () => {
  if (isIDBSupported()) {
    return createIDBStorage();
  } else {
    console.warn('IndexedDB not supported, falling back to localStorage');
    return createFallbackStorage();
  }
};