import { ApiError } from "./api-client";
import { toCreateOrderRequest } from "./order-request";
import type {
  CompleteVisitRequest,
  CreateOrderRequest,
  UpdateKitchenOrderRequest,
} from "@/types/api-contracts";
import type { OfflineOrder } from "@/types/cart";

/** Attempts before an entry is parked as a dead letter for manual retry. */
export const MAX_SYNC_ATTEMPTS = 10;
export const MAX_BACKOFF_MS = 15 * 60_000;
export const MAX_OFFLINE_ORDER_AGE_MS = 4 * 60 * 60_000;

export const isOrderExpired = (
  order: OfflineOrder,
  now: number = Date.now()
): boolean => {
  const created = new Date(order.createdAt).getTime();
  return !Number.isNaN(created) && now - created > MAX_OFFLINE_ORDER_AGE_MS;
};

/**
 * How long a `syncing` flag is trusted. A tab that is closed mid-request leaves
 * the flag set, so without a lease the entry would never be retried again.
 */
export const SYNC_LEASE_MS = 90_000;

/** Failures that will resolve on their own: retry instead of parking. */
const RETRYABLE_STATUSES = new Set([408, 425, 429]);

/**
 * One queued action, fully typed. `create` is the only operation that can
 * produce a new order, which is why it carries the strict request contract.
 */
export type SyncOperation =
  | { method: "post"; url: "/api/order/create"; body: CreateOrderRequest }
  | {
      method: "post";
      url: "/api/order/cancel";
      body: { orderId: number | string };
    }
  | { method: "post"; url: "/api/order/complete"; body: CompleteVisitRequest }
  | {
      method: "patch";
      url: string;
      body: UpdateKitchenOrderRequest | Record<string, never>;
    };

export const isLeaseActive = (
  order: OfflineOrder,
  now: number = Date.now()
): boolean =>
  order.syncing &&
  typeof order.syncingSince === "number" &&
  now - order.syncingSince < SYNC_LEASE_MS;

/** Releases leases left behind by a tab that died mid-sync. */
export const reclaimStaleLeases = (
  orders: OfflineOrder[],
  now: number = Date.now()
): OfflineOrder[] =>
  orders.map((order) =>
    order.syncing && !isLeaseActive(order, now)
      ? { ...order, syncing: false, syncingSince: null }
      : order
  );

export const hasStaleLease = (
  orders: OfflineOrder[],
  now: number = Date.now()
): boolean =>
  orders.some((order) => order.syncing && !isLeaseActive(order, now));

/** True when the exponential backoff window has elapsed. */
export const isDue = (order: OfflineOrder, now: number = Date.now()): boolean => {
  if (!order.nextRetryAt) return true;
  const retryAt = new Date(order.nextRetryAt).getTime();
  return Number.isNaN(retryAt) || retryAt <= now;
};

export const backoffFor = (
  attempts: number,
  random: () => number = Math.random
): number => {
  const base = Math.min(MAX_BACKOFF_MS, 2 ** attempts * 1_000);
  // Jitter keeps every till from retrying on the same tick after an outage.
  return Math.round(base * (0.75 + random() * 0.5));
};

function extractApiStatus(
  error: unknown
): { status: number; message: string } | null {
  if (!error || typeof error !== "object") return null;
  const status =
    "status" in error && typeof error.status === "number"
      ? error.status
      : error instanceof ApiError && typeof error.status === "number"
        ? error.status
        : null;
  if (status === null) return null;
  const message =
    "message" in error && typeof error.message === "string"
      ? error.message
      : "";
  return { status, message };
}

/**
 * A 4xx means the server rejected the payload, so retrying forever is pointless.
 * Auth and conflict responses are excluded: they resolve on their own once the
 * user signs in again or the table is released.
 */
export const isPermanentFailure = (error: unknown): boolean => {
  const info = extractApiStatus(error);
  if (!info) return false;
  const { status } = info;
  if (status >= 500) return false;
  if (RETRYABLE_STATUSES.has(status)) return false;
  if (status === 401 || status === 403 || status === 409) return false;
  return status >= 400 && status < 500;
};

/**
 * Status changes are desired end states, not one-shot commands. A replay after
 * a lost response comes back as 400 ("already cancelled"), 404 or 409 — the
 * outcome already holds, so the entry can be dropped. Auth, throttling and
 * timeouts still retry.
 */
export const isAlreadyApplied = (error: unknown): boolean => {
  const info = extractApiStatus(error);
  if (!info) return false;
  const { status, message } = info;
  if (status < 400 || status >= 500) return false;
  if (RETRYABLE_STATUSES.has(status)) return false;
  if (status === 401 || status === 403) return false;
  if (status === 404 || status === 409) return true;
  if (
    status === 400 &&
    typeof message === "string" &&
    /already|closed|terminal/i.test(message)
  ) {
    return true;
  }
  return false;
};

export const buildOperation = (order: OfflineOrder): SyncOperation | null => {
  if (!order.id && (order.status === "cancelled" || order.status === "canceled")) {
    return null;
  }

  if (order.actionType !== "status-update" || !order.id) {
    return {
      method: "post",
      url: "/api/order/create",
      body: toCreateOrderRequest(order),
    };
  }

  const orderId = order.id;

  switch (order.status) {
    case "completed":
      return {
        method: "post",
        url: "/api/order/complete",
        body: { orderId },
      };
    case "cancelled":
    case "canceled":
      return {
        method: "post",
        url: "/api/order/cancel",
        body: { orderId },
      };
    case "preparing":
    case "ready":
      return {
        method: "patch",
        url: `/api/kitchen/${orderId}`,
        body: { status: order.status },
      };
    case "served":
      return { method: "patch", url: `/api/order/serve/${orderId}`, body: {} };
    default:
      return null;
  }
};
