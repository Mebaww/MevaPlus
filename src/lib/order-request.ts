import type {
  CreateOrderItemAddOnRequest,
  CreateOrderItemModifierGroupRequest,
  CreateOrderItemModifierOptionRequest,
  CreateOrderItemRequest,
  CreateOrderRequest,
} from "@/types/api-contracts";
import type { OrderPlacementPayload } from "@/types/cart";

/**
 * Maps the cart's presentation-rich shape to the minimal order request.
 *
 * The cart keeps names, prices and computed totals because it renders them,
 * and the offline queue persists the same shape so a queued order can be shown
 * while offline. None of that belongs on the wire: the server prices every line
 * from the menu, so this mapper is the single place that decides what an order
 * request actually contains.
 */

function toPositiveInt(value: unknown): number | null {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim().length > 0
        ? Number(value)
        : Number.NaN;

  return Number.isInteger(number) && number > 0 ? number : null;
}

function toQuantity(value: unknown): number {
  return toPositiveInt(value) ?? 1;
}

function mapAddOns(
  addOns: OrderPlacementPayload["items"][number]["addOns"] | undefined
): CreateOrderItemAddOnRequest[] {
  if (!Array.isArray(addOns)) return [];

  const mapped: CreateOrderItemAddOnRequest[] = [];
  for (const addOn of addOns) {
    const addOnId = toPositiveInt(addOn?.addOnId);
    if (!addOnId) continue;
    mapped.push({ addOnId, quantity: toQuantity(addOn.quantity) });
  }
  return mapped;
}

function mapModifiers(
  modifiers: OrderPlacementPayload["items"][number]["modifiers"] | undefined
): CreateOrderItemModifierGroupRequest[] {
  if (!Array.isArray(modifiers)) return [];

  const mapped: CreateOrderItemModifierGroupRequest[] = [];
  for (const group of modifiers) {
    const groupId = toPositiveInt(group?.groupId);
    if (!groupId) continue;

    const options: CreateOrderItemModifierOptionRequest[] = [];
    for (const option of group.options ?? []) {
      const modifierOptionId = toPositiveInt(option?.modifierOptionId);
      if (!modifierOptionId) continue;
      options.push({ modifierOptionId, quantity: toQuantity(option.quantity) });
    }

    if (options.length > 0) mapped.push({ groupId, options });
  }
  return mapped;
}

function mapItem(
  item: OrderPlacementPayload["items"][number] | undefined
): CreateOrderItemRequest | null {
  const dishId = toPositiveInt(item?.dishId);
  if (!dishId) return null;

  const addOns = mapAddOns(item?.addOns);
  const modifiers = mapModifiers(item?.modifiers);
  const note = typeof item?.note === "string" ? item.note.trim() : "";

  return {
    dishId,
    quantity: toQuantity(item?.quantity),
    ...(note ? { note } : {}),
    ...(addOns.length > 0 ? { addOns } : {}),
    ...(modifiers.length > 0 ? { modifiers } : {}),
  };
}

/** Builds the exact `POST /api/order/create` body from a cart/offline order. */
export function toCreateOrderRequest(
  order: OrderPlacementPayload & { offlineId?: string | null }
): CreateOrderRequest {
  const items: CreateOrderItemRequest[] = [];
  for (const item of order.items ?? []) {
    const mapped = mapItem(item);
    if (mapped) items.push(mapped);
  }

  const tableId = order.type === "dine_in" ? toPositiveInt(order.tableId) : null;
  const guests = toPositiveInt(order.guests);
  const userId = toPositiveInt(order.userId);
  const offlineId =
    typeof order.offlineId === "string" && order.offlineId.trim().length > 0
      ? order.offlineId.trim()
      : null;

  return {
    type: order.type,
    ...(tableId ? { tableId } : {}),
    ...(guests ? { guests } : {}),
    ...(userId ? { userId } : {}),
    ...(offlineId ? { offlineId } : {}),
    items,
  };
}
