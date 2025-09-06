"use client"
import { get, set, del, keys, createStore } from 'idb-keyval';

const tablesStore = createStore('pos-cache-tables', 'tables');
const ordersStore = createStore('pos-cache-orders', 'orders');
const menuStore = createStore('pos-cache-menu', 'menu');
const ongoingStore = createStore('pos-cache-OngoingOrders', 'ongoingOrders')
const deliveryStore = createStore('pos-cache-delivery', 'delivery');
const stateStore = createStore('pos-cache-state', 'state');

export const cache = {
  // Set data with expiration
  set: async (key, data, store, expiresInHours = 24) => {
    try {
      const item = {
        data,
        timestamp: Date.now(),
        expires: Date.now() + (expiresInHours * 60 * 60 * 1000),
      };
      await set(key, item, store);
    } catch (err) {
      console.error('Cache set error:', err);
    }
  },

  // Get data with expiration check
  get: async (key, store) => {
    try {
      const item = await get(key, store);
      if (!item) return null;

      if (Date.now() > item.expires) {
        await del(key, store);
        return null;
      }
      
      return item.data;
    } catch (err) {
      console.error('Cache get error:', err);
      return null;
    }
  },
};

// Specific cache functions for your data types
export const tableCache = {
  set: (data) => cache.set('tables', data, tablesStore, 24),
  get: () => cache.get('tables', tablesStore),
};

export const menuCache = {
  set: (data) => cache.set('menu', data, menuStore, 6),
  get: () => cache.get('menu', menuStore),
};
export const ongoingOrdersCache = {
  set: (data) => cache.set('ongoingOrders', data, ongoingStore, 2),
  get: () => cache.get('ongoingOrders', ongoingStore)
}

export const ordersCache = {
  set: (data) => cache.set('orders', data, ordersStore, 168),
  get: () => cache.get('orders', ordersStore),
};

export const deliveryCache = {
  set: (data) => cache.set('delivery', data, deliveryStore, 24),
  get: () => cache.get('delivery', deliveryStore),
};

export const stateCache = {
  set: (data) => cache.set('state', data, stateStore),
  get: () => cache.get('state', stateStore),
};
// Add this initialization function
export const initializeCache = async () => {
  try {
    // Try to write a small test value to each store to create the databases
    const testData = { initialized: true, timestamp: Date.now() };
    
    await Promise.allSettled([
      set('__init__', testData, tablesStore),
      set('__init__', testData, ordersStore),
      set('__init__', testData, menuStore),
      set('__init__', testData, deliveryStore),
      set('__init__', testData, stateStore)
    ]);
    
    // Clean up test data
    await Promise.allSettled([
      del('__init__', tablesStore),
      del('__init__', ordersStore),
      del('__init__', menuStore),
      del('__init__', deliveryStore),
      del('__init__', stateStore)
    ]);
    
    console.log('✅ IndexedDB databases initialized');
  } catch (error) {
    console.error('❌ Failed to initialize IndexedDB:', error);
  }
};

// Initialize on import
if (typeof window !== 'undefined') {
  setTimeout(initializeCache, 1000);
}