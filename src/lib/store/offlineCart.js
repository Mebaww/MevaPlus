import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createIDBStorage } from "./idb";
import { offlineOrdersCache } from "@/lib/cache/offlineOrdersCache";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";
import toast from "react-hot-toast";

export const useOfflineCartStore = create(
  persist(
    (set, get) => ({
      // ========== STATE ==========
      ordersQueue: [],
      socket: null,
      isConnected: false,
      restaurantId: null,
      isSyncing: false,
      lastSyncTime: null,

      // ========== SOCKET ACTIONS ==========
      setSocket: (socket, restaurantId) => set({
        socket,
        isConnected: !!socket,
        restaurantId
      }),

      // ========== OFFLINE ORDERS MANAGEMENT ==========
      initialize: async () => {
        try {
          const savedOrders = await offlineOrdersCache.getOrders();
          set({ ordersQueue: savedOrders });
          console.log("📦 Loaded offline orders from IndexedDB:", savedOrders.length);
        } catch (error) {
          console.error("Failed to initialize offline orders:", error);
          set({ ordersQueue: [] });
        }
      },

      addOfflineOrder: async (order, role) => {
        const authorizedRoles = ["cashier", "owner", "manager", "waiter"];
        if (!authorizedRoles.includes(role)) {
          console.warn("Unauthorized role for offline orders");
          return;
        }

        const offlineOrder = {
          ...order,
          offlineId: uuidv4(),
          pendingSync: true,
          createdAt: new Date().toISOString(),
          status: "pending",
          syncAttempts: 0,
          lastError: null,
          syncing: false,
          actionType: 'create', // Explicitly mark action type
        };

        try {
          await offlineOrdersCache.addOrder(offlineOrder);
          set((state) => ({
            ordersQueue: [...state.ordersQueue, offlineOrder],
          }));
          console.log("✅ Offline order saved to IndexedDB");
          return offlineOrder;
        } catch (error) {
          console.error("Failed to save offline order:", error);
          throw error;
        }
      },

      updateOrderStatus: async (offlineId, newStatus) => {
        try {
          const currentQueue = get().ordersQueue;
          const orderToUpdate = currentQueue.find(o => o.offlineId === offlineId);

          if (!orderToUpdate) {
            console.error("Could not find order to update status:", offlineId);
            return;
          }

          if (newStatus === 'canceled' && !orderToUpdate.id) {
            await offlineOrdersCache.removeOrder(offlineId);
            set(state => ({
              ordersQueue: state.ordersQueue.filter(o => o.offlineId !== offlineId)
            }));
            console.log(`🗑️ New offline order ${offlineId} canceled and removed.`);
            return;
          }

          const updatedOrderData = {
            ...orderToUpdate,
            status: newStatus,
            pendingSync: true,
            syncAttempts: 0,
            syncing: false,
            lastError: null,
            actionType: 'status-update',
          };

          await offlineOrdersCache.updateOrder(offlineId, updatedOrderData);
          set(state => ({
            ordersQueue: state.ordersQueue.map(o => o.offlineId === offlineId ? updatedOrderData : o)
          }));
          console.log(`✅ Offline order ${offlineId} status updated to ${newStatus}.`);
        } catch (error) {
          console.error(`Failed to update status for offline order ${offlineId}:`, error);
        }
      },

      // ========== SYNC MANAGEMENT (CENTRALIZED) ==========
      syncAllPendingOrders: async () => {
        const state = get();
        if (state.isSyncing) {
          console.log('✅ Sync already in progress, skipping...');
          return 0;
        }
        
        set({ isSyncing: true });

        try {
          const offlineOrders = await offlineOrdersCache.getOrders();
          
          const pendingOrders = offlineOrders.filter(order =>
            order.pendingSync &&
            order.syncAttempts < 5 &&
            !order.syncing
          );

          if (pendingOrders.length === 0) {
            console.log('✅ No pending orders to sync');
            set({ isSyncing: false, lastSyncTime: new Date() });
            return 0;
          }

          console.log(`🔄 Syncing ${pendingOrders.length} offline orders...`);
          let successfulSyncs = 0;

          // Process orders sequentially to avoid race conditions on the backend
          for (const order of pendingOrders) {
            try {
              await get().syncSingleOrder(order);
              successfulSyncs++;
            } catch (error) {
              console.error(`Failed to sync order ${order.offlineId}:`, error);
              // Small delay to prevent hammering the server on failure
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }

          if (successfulSyncs > 0) {
            toast.success(`Synced ${successfulSyncs} offline order(s)`);
          }

          set({ isSyncing: false, lastSyncTime: new Date() });
          return successfulSyncs;

        } catch (error) {
          console.error('Store sync failed:', error);
          set({ isSyncing: false });
          throw error;
        }
      },

      syncSingleOrder: async (offlineOrder) => {
        if (!offlineOrder.pendingSync) return;

        try {
          await offlineOrdersCache.updateOrder(offlineOrder.offlineId, { syncing: true });
          set((state) => ({
            ordersQueue: state.ordersQueue.map((o) =>
              o.offlineId === offlineOrder.offlineId ? { ...o, syncing: true } : o
            ),
          }));
          
          let endpoint, payload, eventType;

          if (offlineOrder.actionType === 'status-update' && offlineOrder.id) {
            endpoint = offlineOrder.status === 'completed' ? '/api/order/complete' : '/api/order/cancel';
            payload = {
              orderId: offlineOrder.id,
              ...(offlineOrder.visitId ? { visitId: offlineOrder.visitId } : {})
            };
            eventType = 'order-status-update';
          } else {
            endpoint = '/api/order/create';
            payload = offlineOrder;
            eventType = 'order-placed';
          }

          const response = await axios.post(endpoint, payload);
          const realOrder = response.data.order; // ✅ Updated to get the order object

          await offlineOrdersCache.removeOrder(offlineOrder.offlineId);
          set((state) => ({
            ordersQueue: state.ordersQueue.filter(
              (o) => o.offlineId !== offlineOrder.offlineId
            ),
          }));

          // ✅ The key change is here
          if (get().socket && get().isConnected) {
            // Check if the action type is 'create' before emitting 'order-placed'
            if (offlineOrder.actionType === 'create') {
              get().socket.emit('order-placed', {
                order: realOrder,
                room: get().restaurantId,
              });
              console.log("✅ Emitted order-placed event for synced order:", realOrder.id);
            } else {
              // For status updates, use the appropriate event type
              get().socket.emit(eventType, {
                order: realOrder,
                room: get().restaurantId,
              });
              console.log(`✅ Emitted ${eventType} event for synced order:`, realOrder.id);
            }
          }

        } catch (error) {
          console.warn("Failed to sync order:", offlineOrder.offlineId, error);
          const updatedOrderData = {
            syncing: false,
            syncAttempts: (offlineOrder.syncAttempts || 0) + 1,
            lastError: error.response?.data?.message || error.message,
          };
          await offlineOrdersCache.updateOrder(offlineOrder.offlineId, updatedOrderData);
          set((state) => ({
            ordersQueue: state.ordersQueue.map((o) =>
              o.offlineId === offlineOrder.offlineId
                ? { ...o, ...updatedOrderData }
                : o
            ),
          }));
          throw error;
        }
      },

      getSyncStats: () => {
        const ordersQueue = get().ordersQueue;
        return {
          total: ordersQueue.length,
          pending: ordersQueue.filter((o) => o.pendingSync).length,
          failed: ordersQueue.filter((o) => o.syncAttempts > 0).length,
          syncing: ordersQueue.filter((o) => o.syncing).length,
        };
      },

      // ========== UTILITY FUNCTIONS ==========
      clearQueue: async () => {
        set({ ordersQueue: [] });
        await offlineOrdersCache.clearOrders();
      },
    }),
    {
      name: "offline-cart-storage",
      storage: createIDBStorage(),
      partialize: (state) => ({ ordersQueue: [] }),
      onRehydrateStorage: () => async (state) => {
        if (state?.initialize) {
          await state.initialize();
        }
      },
    }
  )
);