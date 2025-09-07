"use client";

import { get, set, del, createStore } from 'idb-keyval';


const offlineOrdersStore = createStore('pos-offline-orders', 'offline-orders');

export const initializeOfflineOrdersDB = async () => {
  try {
    // Try to write and read a test value to ensure the database is created
    const testData = { initialized: true, timestamp: Date.now() };
    await set('__init__', testData, offlineOrdersStore);
    await del('__init__', offlineOrdersStore);
    console.log('✅ Offline orders database initialized');
  } catch (error) {
    console.error('❌ Failed to initialize offline orders database:', error);
  }
};

export const offlineOrdersCache = {
  initialize: async () => {
    await initializeOfflineOrdersDB();
  },

  // Save offline orders
  setOrders: async (orders) => {
    try {
      await set('offline-orders', orders, offlineOrdersStore);
      console.log('💾 Offline orders saved to IndexedDB');
    } catch (error) {
      console.error('Failed to save offline orders:', error);
    }
  },

  // Get offline orders with proper error handling
  getOrders: async () => {
    try {
      // Ensure database is initialized first
      await initializeOfflineOrdersDB();
      const orders = await get('offline-orders', offlineOrdersStore);
      return orders || [];
    } catch (error) {
      console.error('Failed to get offline orders:', error);
      return [];
    }
  },

  // Clear all offline orders
  clearOrders: async () => {
    try {
      await initializeOfflineOrdersDB();
      await del('offline-orders', offlineOrdersStore);
      console.log('🧹 Offline orders cleared from IndexedDB');
    } catch (error) {
      console.error('Failed to clear offline orders:', error);
    }
  },

  // Add single order
  addOrder: async (order) => {
    try {
      await initializeOfflineOrdersDB();
      const currentOrders = await offlineOrdersCache.getOrders();
      const updatedOrders = [...currentOrders, order];
      await offlineOrdersCache.setOrders(updatedOrders);
      return updatedOrders;
    } catch (error) {
      console.error('Failed to add offline order:', error);
      throw error;
    }
  },

  // Remove single order
  removeOrder: async (offlineId) => {
    try {
      await initializeOfflineOrdersDB();
      const currentOrders = await offlineOrdersCache.getOrders();
      const updatedOrders = currentOrders.filter(order => order.offlineId !== offlineId);
      await offlineOrdersCache.setOrders(updatedOrders);
      return updatedOrders;
    } catch (error) {
      console.error('Failed to remove offline order:', error);
      throw error;
    }
  },

  // Update order
  updateOrder: async (offlineId, updates) => {
    try {
      await initializeOfflineOrdersDB();
      const currentOrders = await offlineOrdersCache.getOrders();
      const updatedOrders = currentOrders.map(order =>
        order.offlineId === offlineId ? { ...order, ...updates } : order
      );
      await offlineOrdersCache.setOrders(updatedOrders);
      return updatedOrders;
    } catch (error) {
      console.error('Failed to update offline order:', error);
      throw error;
    }
  }
};

// Initialize on import (but only in browser)
if (typeof window !== 'undefined') {
  // Initialize with a small delay to avoid blocking the main thread
  setTimeout(() => {
    initializeOfflineOrdersDB().catch(() => {
      // Silent fail for auto-init
    });
  }, 1000);
}