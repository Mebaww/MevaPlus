import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createIDBStorage } from "./idb";
import { offlineOrdersCache } from "@/lib/cache/offlineOrdersCache";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { toCreateOrderRequest } from "@/lib/order-request";
import { v4 as uuidv4 } from "uuid";
import toast from "react-hot-toast";
import type {
  OfflineCartStore,
  OfflineOrder,
  OrderPlacementPayload,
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
      restaurantId: null,
      isSyncing: false,
      lastSyncTime: null,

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

          const now = Date.now();
          const pendingOrders = offlineOrders.filter(
            (order) =>
              order.pendingSync &&
              !order.syncing &&
              !order.deadLetter &&
              (!order.nextRetryAt ||
                new Date(order.nextRetryAt).getTime() <= now)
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
          let payload: unknown;
          let method: "post" | "patch" = "post";

          if (offlineOrder.actionType === "status-update" && offlineOrder.id) {
            const orderId = offlineOrder.id;

            if (offlineOrder.status === "completed") {
              // Closing a visit requires the visit id; the API resolves it from
              // the order id when only orderId is supplied.
              endpoint = "/api/order/complete";
              payload = { orderId };
            } else if (
              offlineOrder.status === "cancelled" ||
              offlineOrder.status === "canceled"
            ) {
              endpoint = "/api/order/cancel";
              payload = { orderId };
            } else if (
              offlineOrder.status === "preparing" ||
              offlineOrder.status === "ready"
            ) {
              endpoint = `/api/kitchen/${orderId}`;
              payload = { status: offlineOrder.status };
              method = "patch";
            } else if (offlineOrder.status === "served") {
              endpoint = `/api/order/serve/${orderId}`;
              payload = {};
              method = "patch";
            } else {
              throw new Error(
                `Unsupported offline status transition: ${offlineOrder.status}`
              );
            }
          } else {
            endpoint = "/api/order/create";
            // Offline entries keep cart presentation data so they can still be
            // rendered while queued; only the minimal request goes on the wire.
            payload = toCreateOrderRequest(offlineOrder);
          }

          if (method === "patch") {
            await api.patch<unknown>(endpoint, payload);
          } else {
            await api.post<unknown>(endpoint, payload);
          }

          await offlineOrdersCache.removeOrder(
            offlineOrder.offlineId,
            get().restaurantId
          );
          set((state) => ({
            ordersQueue: state.ordersQueue.filter(
              (o) => o.offlineId !== offlineOrder.offlineId
            ),
          }));
        } catch (error) {
          console.warn("Failed to sync order:", offlineOrder.offlineId, error);

          const attempts = (offlineOrder.syncAttempts || 0) + 1;
          const maxAttempts = 10;
          // Exponential backoff capped at 15 minutes so a sustained outage does
          // not hammer the API, and a permanently invalid entry is parked
          // instead of being retried forever.
          const backoffMs = Math.min(15 * 60_000, 2 ** attempts * 1_000);

          const updatedOrderData = {
            syncing: false,
            syncAttempts: attempts,
            deadLetter: attempts >= maxAttempts,
            nextRetryAt: new Date(Date.now() + backoffMs).toISOString(),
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
