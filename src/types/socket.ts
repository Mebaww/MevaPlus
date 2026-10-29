import type { Socket as ClientSocket } from "socket.io-client";
import type {
  OrderStatus,
  OrderType,
  TableStatus,
  VisitStatus,
} from "./pos";

/**
 * Realtime wire contracts.
 *
 * These types are the single source of truth for every payload the trusted
 * backend publishes through the socket service. Both the Next.js routes and the
 * browser listeners import them, so a payload change breaks the build on both
 * sides instead of silently shipping `undefined` to a POS device.
 *
 * Keep `webssocket/src/types.ts` in lockstep with this file: that package is a
 * separate CommonJS build and cannot import the `@/` path alias.
 */

// ---------------------------------------------------------------------------
// Order projection
// ---------------------------------------------------------------------------

export interface RealtimeOrderItemAddOn {
  id: number;
  addOnId: number;
  name: string;
  quantity: number;
  price: number;
}

export interface RealtimeOrderItemModifier {
  id: number;
  modifierOptionId: number;
  modifierGroupId: number;
  quantity: number;
  modifierOption: {
    id: number;
    name: string;
    price: number;
  } | null;
}

export interface RealtimeOrderItem {
  id: number;
  dishId: number;
  name: string;
  quantity: number;
  basePrice: number;
  addOnsTotal: number;
  totalPrice: number;
  note: string | null;
  dish?: { id: number; name: string } | null;
  addOns: RealtimeOrderItemAddOn[];
  modifierSelections: RealtimeOrderItemModifier[];
}

/**
 * Minimal, tenant-safe order shape sent over the socket.
 *
 * It intentionally omits presentation-only and sensitive data (full menu
 * graphs, phone numbers, invitation data, etc.). The shape is structurally
 * assignable to `OrderSummary`, so existing presentation components keep
 * working without widening the wire payload.
 */
export interface RealtimeOrder {
  id: number;
  createdAt: string;
  status: OrderStatus;
  type: OrderType;
  guests: number;
  userId: number;
  restaurantId: number;
  total: number;
  visitId: number | null;
  tableId: number | null;
  table: {
    id?: number;
    name: string;
    status?: TableStatus;
  } | null;
  user: {
    id: number;
    name: string | null;
    role: string | null;
  } | null;
  items: RealtimeOrderItem[];
}

// ---------------------------------------------------------------------------
// Visit projection
// ---------------------------------------------------------------------------

/**
 * Visits are sent without their full order graph. Consumers already hold the
 * orders they rendered and merge these scalar fields into local state, which
 * keeps `visit-paid` / `visit-closed` payloads tiny and predictable.
 */
export interface RealtimeVisit {
  id: number;
  status: VisitStatus;
  type: OrderType;
  restaurantId: number;
  tableId: number | null;
  table: {
    id?: number;
    name: string;
    status?: TableStatus;
  } | null;
  startedAt?: string;
  paidAt?: string | null;
  endedAt?: string | null;
  orders?: RealtimeOrder[];
}

// ---------------------------------------------------------------------------
// Event payloads
// ---------------------------------------------------------------------------

export interface OrderPlacedPayload {
  order: RealtimeOrder;
}

/**
 * Common denominator of every event that carries a full order projection.
 *
 * A handler registered on several order events (placed / status / served /
 * cancelled) accepts this instead of hand-widening the payload, so the shared
 * wire contract stays the single source of truth.
 */
export interface OrderEventPayload {
  order: RealtimeOrder;
}

export interface OrderStatusUpdatePayload {
  order: RealtimeOrder;
  orderId: number;
  status: OrderStatus;
}

export interface OrderServedPayload {
  order: RealtimeOrder;
  orderId: number;
}

export interface OrderCancelledPayload {
  order: RealtimeOrder;
  orderId: number;
}

export interface VisitPayload {
  visit: RealtimeVisit;
}

export interface ServerToClientEvents {
  "order-placed": (data: OrderPlacedPayload) => void;
  "order-status-update": (data: OrderStatusUpdatePayload) => void;
  "order-served": (data: OrderServedPayload) => void;
  "order-cancelled": (data: OrderCancelledPayload) => void;
  "visit-paid": (data: VisitPayload) => void;
  "visit-closed": (data: VisitPayload) => void;
}

export interface ClientToServerEvents {
  join: (roomId: string | number | null) => void;
  leave: (roomId: string | number | null) => void;
}

export type TypedSocket = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

export interface UseSocketReturn {
  socket: TypedSocket;
  isConnected: boolean;
  /**
   * Increments every time an already-connected socket reconnects. Consumers use
   * it as a fetch dependency to resynchronise after events may have been missed
   * during a network interruption.
   */
  connectionEpoch: number;
}

/** Every event the backend is allowed to publish to a tenant room. */
export type RealtimeEvent = keyof ServerToClientEvents;

/** Maps each realtime event to its exact payload contract. */
export type RealtimeEventPayloads = {
  "order-placed": OrderPlacedPayload;
  "order-status-update": OrderStatusUpdatePayload;
  "order-served": OrderServedPayload;
  "order-cancelled": OrderCancelledPayload;
  "visit-paid": VisitPayload;
  "visit-closed": VisitPayload;
};
