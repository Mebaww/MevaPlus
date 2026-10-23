export const ORDER_STATUSES = [
  "ordered",
  "preparing",
  "ready",
  "served",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  ordered: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "cancelled"],
  served: ["completed"],
  completed: [],
  cancelled: [],
};

export function canTransitionOrder(from: string, to: string): boolean {
  const next = TRANSITIONS[from as OrderStatus];
  return Boolean(next?.includes(to as OrderStatus));
}

export function canCancelOrder(status: string): boolean {
  return status === "ordered" || status === "preparing";
}

export function nextOrderStatuses(status: string): readonly OrderStatus[] {
  return TRANSITIONS[status as OrderStatus] ?? [];
}
