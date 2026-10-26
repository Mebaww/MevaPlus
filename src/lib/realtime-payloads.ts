import type {
  OrderStatus,
  OrderType,
  TableStatus,
  VisitStatus,
} from "@/types/pos";
import type {
  RealtimeOrder,
  RealtimeOrderItem,
  RealtimeVisit,
} from "@/types/socket";

/**
 * Projections for realtime payloads.
 *
 * Prisma rows are shaped for database reads, not for the wire. Sending a full
 * row leaks fields that no POS screen needs (phone numbers, menu graphs,
 * unrelated relations) and makes every event larger. These functions select
 * exactly what the clients render, which keeps payloads small, deterministic
 * and easy to validate on the socket server.
 */

type OrderSource = {
  id: number;
  createdAt: Date | string;
  status: string;
  type: string;
  guests: number;
  userId: number;
  restaurantId: number;
  total: number;
  visitId: number | null;
  tableId: number | null;
  /**
   * Required (not optional) on purpose: every realtime order must carry the
   * table and user columns the POS screens render, so a caller that forgets to
   * `include` them fails to compile instead of broadcasting `null` and showing
   * "Delivery" for a dine-in order.
   */
  table: {
    id?: number;
    name: string;
    status?: string;
  } | null;
  user: {
    id?: number;
    name?: string | null;
    role?: string | null;
  } | null;
  items: Array<{
    id: number;
    dishId: number;
    name: string;
    quantity: number;
    basePrice: number;
    addOnsTotal: number;
    totalPrice: number;
    note: string | null;
    isVoided?: boolean;
    dish?: { id: number; name: string } | null;
    addOns?: Array<{
      id: number;
      addOnId: number;
      name: string;
      quantity: number;
      price: number;
    }>;
    modifierSelections?: Array<{
      id: number;
      modifierOptionId: number;
      modifierGroupId: number;
      quantity: number;
      modifierOption?: {
        id: number;
        name: string;
        price: number;
      } | null;
    }>;
  }>;
};

type VisitSource = {
  id: number;
  status: string;
  type?: string;
  restaurantId: number;
  tableId: number | null;
  startedAt?: Date | string;
  paidAt?: Date | string | null;
  endedAt?: Date | string | null;
  /** Required for the same reason as `OrderSource.table`. */
  table: {
    id?: number;
    name: string;
    status?: string;
  } | null;
};

function toIso(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function toOrderType(value: string): OrderType {
  return value === "delivery" ? "delivery" : "dine_in";
}

function toTableStatus(value: string | undefined): TableStatus | undefined {
  if (value === "available" || value === "reserved" || value === "on_dine") {
    return value;
  }
  return undefined;
}

function toOrderItem(item: OrderSource["items"][number]): RealtimeOrderItem {
  return {
    id: item.id,
    dishId: item.dishId,
    name: item.name,
    quantity: item.quantity,
    basePrice: item.basePrice,
    addOnsTotal: item.addOnsTotal,
    totalPrice: item.totalPrice,
    note: item.note,
    ...(item.dish ? { dish: { id: item.dish.id, name: item.dish.name } } : {}),
    addOns: (item.addOns ?? []).map((addOn) => ({
      id: addOn.id,
      addOnId: addOn.addOnId,
      name: addOn.name,
      quantity: addOn.quantity,
      price: addOn.price,
    })),
    modifierSelections: (item.modifierSelections ?? []).map((selection) => ({
      id: selection.id,
      modifierOptionId: selection.modifierOptionId,
      modifierGroupId: selection.modifierGroupId,
      quantity: selection.quantity,
      modifierOption: selection.modifierOption
        ? {
            id: selection.modifierOption.id,
            name: selection.modifierOption.name,
            price: selection.modifierOption.price,
          }
        : null,
    })),
  };
}

/** Narrows a Prisma order row to the realtime wire shape. */
export function toRealtimeOrder(source: OrderSource): RealtimeOrder {
  const tableStatus = toTableStatus(source.table?.status);
  const user =
    source.user === null || source.user === undefined
      ? null
      : {
          id: source.user.id ?? source.userId,
          name: source.user.name ?? null,
          role: source.user.role ?? null,
        };

  return {
    id: source.id,
    createdAt: toIso(source.createdAt) ?? new Date(0).toISOString(),
    status: source.status as OrderStatus,
    type: toOrderType(source.type),
    guests: source.guests,
    userId: source.userId,
    restaurantId: source.restaurantId,
    total: source.total,
    visitId: source.visitId,
    tableId: source.tableId,
    table: source.table
      ? {
          ...(source.table.id !== undefined ? { id: source.table.id } : {}),
          name: source.table.name,
          ...(tableStatus ? { status: tableStatus } : {}),
        }
      : null,
    user,
    // Voided lines are tombstones, not work the kitchen or cashier should see.
    items: source.items
      .filter((item) => item.isVoided !== true)
      .map(toOrderItem),
  };
}

/** Narrows a Prisma visit row to the scalar realtime wire shape. */
export function toRealtimeVisit(source: VisitSource): RealtimeVisit {
  const tableStatus = toTableStatus(source.table?.status);

  return {
    id: source.id,
    status: source.status as VisitStatus,
    type: toOrderType(source.type ?? "dine_in"),
    restaurantId: source.restaurantId,
    tableId: source.tableId,
    table: source.table
      ? {
          ...(source.table.id !== undefined ? { id: source.table.id } : {}),
          name: source.table.name,
          ...(tableStatus ? { status: tableStatus } : {}),
        }
      : null,
    startedAt: toIso(source.startedAt) ?? undefined,
    paidAt: toIso(source.paidAt),
    endedAt: toIso(source.endedAt),
  };
}
