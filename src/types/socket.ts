import type { Socket as ClientSocket } from "socket.io-client";
import type { OrderSummary, TableStatus, VisitSummary } from "./pos";

export interface OrderPlacedPayload {
  order: OrderSummary | any;
  room?: string | number | null;
}

export interface OrderStatusUpdatePayload {
  order?: OrderSummary;
  status?: string;
  room?: string | number | null;
  [key: string]: unknown;
}

export interface OrderServedPayload {
  order?: OrderSummary;
  orderId?: number;
  room?: string | number | null;
}

export interface OrderCancelledPayload {
  order?: OrderSummary;
  orderId?: number;
  room?: string | number | null;
}

export interface TableStatusUpdatePayload {
  tableId: number;
  status: TableStatus;
  room?: string | number | null;
}

export interface VisitPayload {
  visit: VisitSummary;
  room?: string | number | null;
}

export interface ServerToClientEvents {
  connect: () => void;
  disconnect: (reason?: string) => void;
  "order-placed": (data: OrderPlacedPayload) => void;
  "order-status-update": (data: OrderStatusUpdatePayload) => void;
  "order-approved": (data: OrderStatusUpdatePayload) => void;
  "order-served": (data: OrderServedPayload | OrderStatusUpdatePayload) => void;
  "order-cancelled": (data: OrderCancelledPayload | OrderStatusUpdatePayload) => void;
  "table-status-update": (data: TableStatusUpdatePayload) => void;
  "visit-paid": (data: VisitPayload) => void;
  "visit-closed": (data: VisitPayload) => void;
  [event: string]: (...args: any[]) => void;
}

export interface ClientToServerEvents {
  join: (roomId: string | number | null) => void;
  leave: (roomId: string | number | null) => void;
  "order-placed": (data: OrderPlacedPayload) => void;
  "order-status-update": (data: OrderStatusUpdatePayload) => void;
  "order-approved": (data: OrderStatusUpdatePayload) => void;
  "order-served": (data: OrderServedPayload | OrderStatusUpdatePayload) => void;
  "order-cancelled": (data: OrderCancelledPayload | OrderStatusUpdatePayload) => void;
  "table-status-update": (data: TableStatusUpdatePayload) => void;
  "visit-paid": (data: VisitPayload) => void;
  "visit-closed": (data: VisitPayload) => void;
  [event: string]: (...args: any[]) => void;
}

export type TypedSocket = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

export interface UseSocketReturn {
  socket: TypedSocket;
  isConnected: boolean;
}
