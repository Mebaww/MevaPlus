import { create } from "zustand";
import { offlineOrdersCache } from "@/lib/cache/offlineOrdersCache";
import { api, getApiErrorMessage } from "@/lib/api-client";
import {
  backoffFor,
  buildOperation,
  hasStaleLease,
  isAlreadyApplied,
  isDue,
  isLeaseActive,
  isOrderExpired,
  isPermanentFailure,
  MAX_SYNC_ATTEMPTS,
  reclaimStaleLeases,
} from "@/lib/offline-sync-policy";
import { v4 as uuidv4 } from "uuid";
import toast from "react-hot-toast";
import type {
  CancelOrderResponse,
  CompleteVisitRequest,
  CompleteVisitResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  UpdateKitchenOrderResponse,
} from "@/types/api-contracts";
import type {
  OfflineCartStore,
  OfflineOrder,
  OrderPlacementPayload,
  SyncOutcome,
  SyncStats,
  SyncSummary,
} from "@/types/cart";

const AUTHORIZED_ROLES = new Set(["cashier", "owner", "manager", "waiter"]);
const RETRY_DELAY_MS = 300;

/** Serializes sync passes across tabs so two windows never race the same queue. */
const SYNC_LOCK_NAME = "mevaplus:offline-order-sync";

const emptySummary = (): SyncSummary => ({
  attempted: 0,
  synced: 0,
  failed: 0,
  deadLettered: 0,
  skipped: 0,
});

/** Returned when another tab already holds the sync lock. */
const skippedSummary = (): SyncSummary => ({ ...emptySummary(), skipped: 1 });

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs `task` while holding a cross-tab lock. When another tab is already
 * syncing, `fallback` is returned instead of starting a competing pass.
 */
const withSyncLock = async <T>(
  task: () => Promise<T>,
  fallback: T
): Promise<T> => {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks?.request) return task();

  return locks.request(
    SYNC_LOCK_NAME,
    { ifAvailable: true },
    async (lock) => (lock ? task() : fallback)
  );
};

// Shared across components and re-renders so a pass is never started twice.
let inFlightSync: Promise<SyncSummary> | null = null;
const inFlightOrders = new Map<string, Promise<SyncOutcome>>();

export const useOfflineCartStore = create<OfflineCartStore>()((set, get) => {
  /**
   * Applies a cache write result. `null` means the IndexedDB transaction
   * failed; the in-memory queue is left untouched instead of being cleared,
   * and the next pass reconciles from the cache.
   */
  const applyCache = (orders: OfflineOrder[] | null) => {
    if (orders) set({ ordersQueue: orders });
  };

  const markSyncing = async (offlineId: string, syncing: boolean) => {
    const scope = get().restaurantId;
    if (!scope) return;
    applyCache(
      await offlineOrdersCache.updateOrder(
        offlineId,
        {
          syncing,
          syncingSince: syncing ? Date.now() : null,
        },
        scope
      )
    );
  };

  const runSingleOrder = async (order: OfflineOrder): Promise<SyncOutcome> => {
    const scope = get().restaurantId;
    if (!scope) {
      return { status: "retry", error: "Restaurant context is not ready." };
    }

    // Re-read so the attempt always uses the freshest persisted payload instead
    // of the snapshot captured by the caller. Fall back to the in-memory queue:
    // a transient IndexedDB read failure must never be mistaken for "already
    // synced", which would drop an order the kitchen never received.
    const cached = await offlineOrdersCache.getOrders(scope);
    const fresh =
      cached.find((entry) => entry.offlineId === order.offlineId) ??
      get().ordersQueue.find((entry) => entry.offlineId === order.offlineId);

    if (!fresh) return { status: "synced", idempotent: false };
    if (fresh.deadLetter) {
      return {
        status: "dead-letter",
        error: fresh.lastError ?? "This order needs a manual retry.",
      };
    }
    if (isOrderExpired(fresh)) {
      const error = "Order expired (created over 4 hours ago). Review manually.";
      await markFailure(fresh, error, true);
      return { status: "dead-letter", error };
    }

    await markSyncing(fresh.offlineId, true);

    const operation = buildOperation(fresh);
    if (!operation) {
      const error = `Unsupported offline status transition: ${fresh.status}`;
      await markFailure(fresh, error, true);
      return { status: "dead-letter", error };
    }

    try {
      if (operation.method === "post" && operation.url === "/api/order/create") {
        await api.post<CreateOrderResponse, CreateOrderRequest>(
          operation.url,
          operation.body
        );
      } else if (operation.method === "post" && operation.url === "/api/order/cancel") {
        await api.post<CancelOrderResponse, { orderId: number | string }>(
          operation.url,
          operation.body
        );
      } else if (operation.method === "post") {
        await api.post<CompleteVisitResponse, CompleteVisitRequest>(
          operation.url,
          operation.body
        );
      } else {
        await api.patch<UpdateKitchenOrderResponse, typeof operation.body>(
          operation.url,
          operation.body
        );
      }

      const orders = await offlineOrdersCache.removeOrder(
        fresh.offlineId,
        scope
      );
      applyCache(orders);
      return { status: "synced", idempotent: false };
    } catch (error) {
      // Status changes are desired end states, not one-shot commands. A replay
      // after a lost response comes back as 400 ("already cancelled"), 404 or
      // 409 — the outcome already holds, so drop the entry instead of parking
      // it as a dead letter.
      if (
        fresh.actionType === "status-update" &&
        isAlreadyApplied(error)
      ) {
        applyCache(
          await offlineOrdersCache.removeOrder(fresh.offlineId, scope)
        );
        return { status: "synced", idempotent: true };
      }

      const message = getApiErrorMessage(
        error,
        error instanceof Error ? error.message : "Sync failed"
      );
      const deadLetter = await markFailure(
        fresh,
        message,
        isPermanentFailure(error)
      );

      return deadLetter
        ? { status: "dead-letter", error: message }
        : { status: "retry", error: message };
    }
  };

  const markFailure = async (
    order: OfflineOrder,
    message: string,
    permanent: boolean
  ): Promise<boolean> => {
    const scope = get().restaurantId;
    const attempts = (order.syncAttempts || 0) + 1;
    const deadLetter = permanent || attempts >= MAX_SYNC_ATTEMPTS;

    const patch: Partial<OfflineOrder> = {
      syncing: false,
      syncingSince: null,
      syncAttempts: attempts,
      deadLetter,
      nextRetryAt: deadLetter
        ? null
        : new Date(Date.now() + backoffFor(attempts)).toISOString(),
      lastError: message,
    };

    applyCache(
      await offlineOrdersCache.updateOrder(order.offlineId, patch, scope)
    );
    return deadLetter;
  };

  const runSyncPass = async (): Promise<SyncSummary> => {
    const scope = get().restaurantId;
    if (!scope) return emptySummary();

    set({ isSyncing: true });

    try {
      const cached = await offlineOrdersCache.getOrders(scope);
      let queue = cached;
      if (hasStaleLease(cached)) {
        const reclaimed = await offlineOrdersCache.mutateOrders(
          scope,
          (orders) => reclaimStaleLeases(orders)
        );
        if (reclaimed) {
          queue = reclaimed;
          applyCache(reclaimed);
        }
      }

      const now = Date.now();
      const due = queue
        .filter(
          (order) =>
            order.pendingSync &&
            !order.deadLetter &&
            !isLeaseActive(order) &&
            isDue(order, now)
        )
        .map((order) => ({ ...order, syncing: false, syncingSince: null }));

      const summary = emptySummary();
      summary.attempted = due.length;

      for (const order of due) {
        const outcome = await get().syncSingleOrder(order);
        if (outcome.status === "synced") {
          summary.synced += 1;
          await sleep(RETRY_DELAY_MS);
        } else {
          summary.failed += 1;
          if (outcome.status === "dead-letter") summary.deadLettered += 1;
          await sleep(RETRY_DELAY_MS);
        }
      }

      if (summary.synced > 0) {
        toast.success(`Synced ${summary.synced} offline order(s)`);
      }

      // Converge with the cache: another tab may have added or removed entries.
      const finalQueue = await offlineOrdersCache.getOrders(scope);
      applyCache(finalQueue);
      return summary;
    } catch (error) {
      console.error("Store sync failed:", error);
      return emptySummary();
    } finally {
      set({ isSyncing: false, lastSyncTime: new Date() });
    }
  };

  return {
    // ========== STATE ==========
    ordersQueue: [],
    restaurantId: null,
    isSyncing: false,
    lastSyncTime: null,

    // ========== OFFLINE ORDERS MANAGEMENT ==========
    initialize: async (restaurantId, options) => {
      if (typeof window === "undefined") return;
      const scope = restaurantId ?? get().restaurantId;
      if (!scope) return;
      if (!options?.force && get().restaurantId === scope) return;

      try {
        const saved = await offlineOrdersCache.getOrders(scope);
        const queue = reclaimStaleLeases(saved);

        // Merge instead of replace: an order placed while the read was in
        // flight lives in memory and must not be dropped from the UI.
        set((state) => {
          const known = new Set(queue.map((order) => order.offlineId));
          const inMemoryOnly = state.ordersQueue.filter(
            (order) => !known.has(order.offlineId)
          );
          return {
            ordersQueue: [...inMemoryOnly, ...queue],
            restaurantId: scope,
          };
        });

        if (hasStaleLease(saved)) {
          // Only touch lease flags, atomically, so a concurrent insert survives.
          await offlineOrdersCache.mutateOrders(scope, reclaimStaleLeases);
        }
      } catch (error) {
        console.error("Failed to initialize offline orders:", error);
        set({ ordersQueue: [], restaurantId: scope });
      }
    },

    addOfflineOrder: async (
      order: OrderPlacementPayload & { offlineId?: string },
      role?: string
    ): Promise<OfflineOrder> => {
      if (!role || !AUTHORIZED_ROLES.has(role)) {
        throw new Error("You are not authorized to place orders.");
      }

      const scope = get().restaurantId ?? order.restaurantId ?? null;
      if (!scope) {
        throw new Error("Restaurant context is not ready");
      }

      const offlineOrder: OfflineOrder = {
        ...order,
        offlineId: order.offlineId?.trim() || uuidv4(),
        pendingSync: true,
        createdAt: new Date().toISOString(),
        status: "pending",
        syncAttempts: 0,
        lastError: null,
        syncing: false,
        syncingSince: null,
        actionType: "create",
        nextRetryAt: null,
        deadLetter: false,
      };

      const orders = await offlineOrdersCache.addOrder(offlineOrder, scope);
      if (!orders) {
        throw new Error(
          "Could not save the order on this device. Please try again."
        );
      }
      set({ ordersQueue: orders, restaurantId: scope });
      return offlineOrder;
    },

    updateOrderStatus: async (offlineId: string, newStatus: string) => {
      const scope = get().restaurantId;
      const orderToUpdate = get().ordersQueue.find(
        (order) => order.offlineId === offlineId
      );

      if (!orderToUpdate) {
        console.error("Could not find order to update status:", offlineId);
        return;
      }

      // Cancelling an order that never reached the server drops it immediately.
      if (
        (newStatus === "canceled" || newStatus === "cancelled") &&
        !orderToUpdate.id
      ) {
        applyCache(await offlineOrdersCache.removeOrder(offlineId, scope));
        return;
      }

      const updatedOrder: OfflineOrder = {
        ...orderToUpdate,
        status: newStatus,
        pendingSync: true,
        syncAttempts: 0,
        lastError: null,
        syncing: false,
        syncingSince: null,
        nextRetryAt: null,
        deadLetter: false,
        // Without a server id the create still has to happen first.
        actionType:
          orderToUpdate.actionType === "status-update" && orderToUpdate.id
            ? "status-update"
            : "create",
      };

      applyCache(
        await offlineOrdersCache.updateOrder(offlineId, updatedOrder, scope)
      );
    },

    // ========== SYNC MANAGEMENT (CENTRALIZED) ==========
    syncAllPendingOrders: async (): Promise<SyncSummary> => {
      // Re-entrant calls (interval + manual + online event) share one pass.
      if (inFlightSync) return inFlightSync;

      let promise: Promise<SyncSummary>;
      promise = withSyncLock(runSyncPass, skippedSummary()).finally(() => {
        if (inFlightSync === promise) inFlightSync = null;
      });
      inFlightSync = promise;
      return promise;
    },

    syncSingleOrder: async (offlineOrder: OfflineOrder): Promise<SyncOutcome> => {
      const existing = inFlightOrders.get(offlineOrder.offlineId);
      if (existing) return existing;

      const promise = runSingleOrder(offlineOrder).finally(() => {
        inFlightOrders.delete(offlineOrder.offlineId);
      });
      inFlightOrders.set(offlineOrder.offlineId, promise);
      return promise;
    },

    retryOrder: async (offlineId: string) => {
      const scope = get().restaurantId;
      if (!scope) return;
      applyCache(
        await offlineOrdersCache.updateOrder(
          offlineId,
          {
            deadLetter: false,
            pendingSync: true,
            syncAttempts: 0,
            nextRetryAt: null,
            lastError: null,
            syncing: false,
            syncingSince: null,
          },
          scope
        )
      );
    },

    retryDeadLetters: async (): Promise<number> => {
      const scope = get().restaurantId;
      if (!scope) return 0;

      // Counted inside the transaction so the number matches what was re-armed.
      let rearmedCount = 0;

      const rearmed = await offlineOrdersCache.mutateOrders(scope, (orders) => {
        rearmedCount = orders.filter((order) => order.deadLetter).length;
        return orders.map((order) =>
          order.deadLetter
            ? {
                ...order,
                deadLetter: false,
                pendingSync: true,
                syncAttempts: 0,
                nextRetryAt: null,
                lastError: null,
                syncing: false,
                syncingSince: null,
              }
            : order
        );
      });

      if (rearmed) applyCache(rearmed);
      return rearmedCount;
    },

    removeOrder: async (offlineId: string) => {
      applyCache(
        await offlineOrdersCache.removeOrder(offlineId, get().restaurantId)
      );
    },

    getSyncStats: (): SyncStats => {
      const ordersQueue = get().ordersQueue;
      return {
        total: ordersQueue.length,
        pending: ordersQueue.filter(
          (order) => order.pendingSync && !order.deadLetter
        ).length,
        deadLetter: ordersQueue.filter((order) => order.deadLetter).length,
        failed: ordersQueue.filter(
          (order) => !order.deadLetter && order.syncAttempts > 0
        ).length,
        syncing: ordersQueue.filter((order) => isLeaseActive(order)).length,
      };
    },

    // ========== UTILITY FUNCTIONS ==========
    clearQueue: async (): Promise<void> => {
      set({ ordersQueue: [] });
      await offlineOrdersCache.clearOrders(get().restaurantId);
    },
  };
});
