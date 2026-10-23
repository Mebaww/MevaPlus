import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createIDBStorage } from "./idb";
import { offlineOrdersCache } from "@/lib/cache/offlineOrdersCache";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";
import toast from "react-hot-toast";
import type {
  OfflineCartStore,
  OfflineOrder,
  OrderPlacementPayload,
  SocketLike,
  SyncStats,
} from "@/types/cart";

type OfflineCartPersistedState = {
  ordersQueue: OfflineOrder[];
};

export const useOfflineCartStore = create<OfflineCartStore>()(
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
      setSocket: (socket: SocketLike, restaurantId: number | null) =>
        set({
          socket,
          isConnected: Boolean(socket),
          restaurantId,
        }),

      // ========== OFFLINE ORDERS MANAGEMENT ==========
      initialize: async (restaurantId?: number | null) => {
        if (typeof window === "undefined") return;
        const scope = restaurantId ?? get().restaurantId;
        if (!scope) return;
        try {
          const savedOrders = await offlineOrdersCache.getOrders(scope);
          set({ ordersQueue: savedOrders || [], restaurantId: scope });
        } catch (error) {
          console.error("Failed to initialize offline orders:", error);
          set({ ordersQueue: [] });
        }
      },

      addOfflineOrder: async (
        order: OrderPlacementPayload & { offlineId?: string },
        role?: string
      ): Promise<OfflineOrder | undefined> => {
        const authorizedRoles = ["cashier", "owner", "manager", "waiter"];
        if (!role || !authorizedRoles.includes(role)) return undefined;

        const scope = get().restaurantId;
        if (!scope) {
          throw new Error("Restaurant context is not ready");
        }

        const offlineOrder: OfflineOrder = {
          ...order,
          offlineId: order.offlineId || uuidv4(),
          pendingSync: true,
          createdAt: new Date().toISOString(),
          status: "pending",
          syncAttempts: 0,
          lastError: null,
          syncing: false,
          actionType: "create",
        };

        try {
          await offlineOrdersCache.addOrder(offlineOrder, scope);
          set((state) => ({
            ordersQueue: [...state.ordersQueue, offlineOrder],
          }));
          return offlineOrder;
        } catch (error) {
          console.error("Failed to save offline order:", error);
          throw error;
        }
      },

      updateOrderStatus: async (offlineId: string, newStatus: string) => {
        try {
          const currentQueue = get().ordersQueue;
          const orderToUpdate = currentQueue.find(
            (o) => o.offlineId === offlineId
          );

          if (!orderToUpdate) {
            console.error("Could not find order to update status:", offlineId);
            return;
          }

          if (newStatus === "canceled" && !orderToUpdate.id) {
            await offlineOrdersCache.removeOrder(offlineId, get().restaurantId);
            set((state) => ({
              ordersQueue: state.ordersQueue.filter(
                (o) => o.offlineId !== offlineId
              ),
            }));
            return;
          }

          const updatedOrderData: OfflineOrder = {
            ...orderToUpdate,
            status: newStatus,
            pendingSync: true,
            syncAttempts: 0,
            syncing: false,
            lastError: null,
            actionType: "status-update",
          };

          await offlineOrdersCache.updateOrder(
            offlineId,
            updatedOrderData,
            get().restaurantId
          );
          set((state) => ({
            ordersQueue: state.ordersQueue.map((o) =>
              o.offlineId === offlineId ? updatedOrderData : o
            ),
          }));
        } catch (error) {
          console.error(
            `Failed to update status for offline order ${offlineId}:`,
            error
          );
        }
      },

      // ========== SYNC MANAGEMENT (CENTRALIZED) ==========
      syncAllPendingOrders: async (): Promise<number> => {
        const state = get();
        if (state.isSyncing) return 0;

        set({ isSyncing: true });

        try {
          const offlineOrders = await offlineOrdersCache.getOrders(
            state.restaurantId
          );

          const pendingOrders = offlineOrders.filter(
            (order) => order.pendingSync && order.syncAttempts < 5 && !order.syncing
          );

          if (pendingOrders.length === 0) {
            set({ isSyncing: false, lastSyncTime: new Date() });
            return 0;
          }

          let successfulSyncs = 0;

          // Process orders sequentially to avoid race conditions on the backend
          for (const order of pendingOrders) {
            try {
              await get().syncSingleOrder(order);
              successfulSyncs++;
            } catch (error) {
              console.error(`Failed to sync order ${order.offlineId}:`, error);
              // Small delay to prevent hammering the server on failure
              await new Promise((resolve) => setTimeout(resolve, 1000));
            }
          }

          if (successfulSyncs > 0) {
            toast.success(`Synced ${successfulSyncs} offline order(s)`);
          }

          set({ isSyncing: false, lastSyncTime: new Date() });
          return successfulSyncs;
        } catch (error) {
          console.error("Store sync failed:", error);
          set({ isSyncing: false });
          throw error;
        }
      },

      syncSingleOrder: async (offlineOrder: OfflineOrder): Promise<void> => {
        if (!offlineOrder.pendingSync) return;

        try {
          await offlineOrdersCache.updateOrder(
            offlineOrder.offlineId,
            { syncing: true },
            get().restaurantId
          );
          set((state) => ({
            ordersQueue: state.ordersQueue.map((o) =>
              o.offlineId === offlineOrder.offlineId ? { ...o, syncing: true } : o
            ),
          }));

          let endpoint: string;
          let payload: Record<string, unknown>;
          let eventType: string;

          if (offlineOrder.actionType === "status-update" && offlineOrder.id) {
            endpoint =
              offlineOrder.status === "completed"
                ? "/api/order/complete"
                : "/api/order/cancel";
            payload = { orderId: offlineOrder.id };
            eventType = "order-status-update";
          } else {
            endpoint = "/api/order/create";
            payload = offlineOrder as unknown as Record<string, unknown>;
            eventType = "order-placed";
          }

          const response = await axios.post(endpoint, payload);
          const result = unwrapApiData<{ order?: unknown }>(response.data);
          const realOrder = result?.order || result;

          await offlineOrdersCache.removeOrder(
            offlineOrder.offlineId,
            get().restaurantId
          );
          set((state) => ({
            ordersQueue: state.ordersQueue.filter(
              (o) => o.offlineId !== offlineOrder.offlineId
            ),
          }));

          const socket = get().socket;
          if (socket && get().isConnected) {
            if (offlineOrder.actionType === "create") {
              socket.emit("order-placed", {
                order: realOrder,
                room: get().restaurantId,
              });
            } else {
              socket.emit(eventType, {
                order: realOrder,
                room: get().restaurantId,
              });
            }
          }
        } catch (error) {
          console.warn("Failed to sync order:", offlineOrder.offlineId, error);
          const updatedOrderData = {
            syncing: false,
            syncAttempts: (offlineOrder.syncAttempts || 0) + 1,
            lastError: getApiErrorMessage(
              error,
              error instanceof Error ? error.message : "Sync failed"
            ),
          };
          await offlineOrdersCache.updateOrder(
            offlineOrder.offlineId,
            updatedOrderData,
            get().restaurantId
          );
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

      getSyncStats: (): SyncStats => {
        const ordersQueue = get().ordersQueue;
        return {
          total: ordersQueue.length,
          pending: ordersQueue.filter((o) => o.pendingSync).length,
          failed: ordersQueue.filter((o) => o.syncAttempts > 0).length,
          syncing: ordersQueue.filter((o) => o.syncing).length,
        };
      },

      // ========== UTILITY FUNCTIONS ==========
      clearQueue: async (): Promise<void> => {
        set({ ordersQueue: [] });
        await offlineOrdersCache.clearOrders(get().restaurantId);
      },
    }),
    {
      name: "offline-cart-storage",
      storage: createIDBStorage<OfflineCartPersistedState>(),
      partialize: (): OfflineCartPersistedState => ({ ordersQueue: [] }),
      onRehydrateStorage: () => async (state) => {
        if (state?.initialize) {
          await state.initialize();
        }
      },
    }
  )
);
