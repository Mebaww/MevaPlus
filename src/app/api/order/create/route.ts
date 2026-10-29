import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toBoundedString, toPositiveInt } from "@/lib/api";
import { fromCents, multiplyCents, toCents } from "@/lib/money";
import { findOpenVisitForTable, lockTable, syncVisitStatusFromOrders } from "@/lib/visit-service";
import type { LockedVisitRow } from "@/lib/visit-service";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeOrder } from "@/lib/realtime-payloads";
import { rateLimit } from "@/lib/rate-limit";
import { Prisma } from "@prisma/client";
import type {
  CreateOrderItemRequest,
  CreateOrderRequest,
  CreateOrderResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];
const ALLOWED_TYPES = new Set(["dine_in", "delivery"]);

const ORDER_INCLUDE = {
  items: {
    include: {
      addOns: true,
      modifierSelections: { include: { modifierOption: true } },
    },
  },
  visit: true,
  table: true,
  user: {
    select: { id: true, name: true, role: true },
  },
} satisfies Prisma.OrderInclude;

function findExistingOrder(restaurantId: number, offlineId: string) {
  if (!offlineId) return null;
  return prisma.order.findFirst({
    where: { restaurantId, offlineId },
    include: ORDER_INCLUDE,
  });
}

/**
 * The HTTP body is untrusted input, so every contract field is optional here and
 * validated at runtime below. Deriving from the shared DTO keeps the accepted
 * shape in lockstep with `useOrderPlacement`'s request type.
 */
type CreateOrderItemInput = Partial<CreateOrderItemRequest>;

type CreateOrderRequestBody = Partial<Omit<CreateOrderRequest, "items">> & {
  tableId?: number | string | null;
  userId?: number | string | null;
  items?: CreateOrderItemInput[];
};

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { user, restaurantId } = context;

  const limit = rateLimit(`order:create:${user.id}`, { max: 20, windowMs: 10_000 });
  if (!limit.allowed) {
    return jsonError("Too many order requests. Please wait a moment.", 429);
  }

  let body: CreateOrderRequestBody;
  try {
    body = (await req.json()) as CreateOrderRequestBody;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const {
    type = "dine_in",
    tableId,
    guests = 1,
    offlineId,
    userId: rawUserId,
    items,
  } = body ?? {};

  if (!ALLOWED_TYPES.has(type)) {
    return jsonError("Order type must be dine_in or delivery", 400);
  }

  if (!Array.isArray(items) || items.length === 0) {
    return jsonError("Order items are required", 400);
  }

  if (items.length > 200) {
    return jsonError("An order cannot contain more than 200 items", 400);
  }

  const parsedGuests = toPositiveInt(guests);
  if (!parsedGuests || parsedGuests > 100) {
    return jsonError("Guests must be a whole number between 1 and 100", 400);
  }

  const normalizedOfflineId =
    offlineId === undefined || offlineId === null
      ? null
      : toBoundedString(String(offlineId), { min: 8, max: 128 });
  if (offlineId !== undefined && offlineId !== null && !normalizedOfflineId) {
    return jsonError("Invalid offline order identifier", 400);
  }

  const parsedTableId = tableId === undefined || tableId === null ? null : toPositiveInt(tableId);
  if (type === "dine_in" && !parsedTableId) {
    return jsonError("A valid table is required for dine-in orders", 400);
  }
  if (type === "delivery" && tableId !== undefined && tableId !== null && !parsedTableId) {
    return jsonError("Invalid table identifier", 400);
  }

  let effectiveUserId = Number(user.id);
  const parsedUserId = toPositiveInt(rawUserId);
  if (parsedUserId && parsedUserId !== effectiveUserId) {
    const creator = await prisma.user.findFirst({
      where: { id: parsedUserId, restaurantId, isDeleted: false },
      select: { id: true },
    });
    if (creator) effectiveUserId = creator.id;
  }

  if (normalizedOfflineId) {
    const existing = await findExistingOrder(restaurantId, normalizedOfflineId);
    if (existing) {
      return jsonSuccess<CreateOrderResponse>({ order: existing, idempotent: true });
    }
  }

  const requestedDishIds: number[] = [];
  for (const item of items) {
    const dishId = toPositiveInt(item?.dishId);
    if (!dishId) return jsonError("Every order item must reference a valid dish", 400);
    requestedDishIds.push(dishId);
  }

  const dishes = await prisma.dish.findMany({
    where: {
      id: { in: [...new Set(requestedDishIds)] },
      restaurantId,
      isDeleted: false,
    },
    include: {
      addOns: { include: { addOn: true } },
      modifierGroups: {
        include: {
          modifierGroup: { include: { options: true } },
        },
      },
    },
  });

  if (dishes.length !== new Set(requestedDishIds).size) {
    return jsonError("One or more dishes are unavailable for this restaurant", 400);
  }

  const dishMap = new Map(dishes.map((dish) => [dish.id, dish]));

  let orderTotalCents = 0;
  const processedItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];

  for (const item of items) {
    const dish = dishMap.get(toPositiveInt(item.dishId)!);
    if (!dish || !dish.available) {
      return jsonError("One or more dishes are unavailable for this restaurant", 400);
    }

    const quantity = toPositiveInt(item.quantity) ?? 1;
    if (quantity > 100) return jsonError("Item quantity is too large", 400);

    const note =
      item.note === undefined || item.note === null
        ? null
        : toBoundedString(String(item.note), { min: 0, max: 500 });
    if (item.note !== undefined && item.note !== null && note === null) {
      return jsonError("Item notes cannot exceed 500 characters", 400);
    }

    const dishPriceCents = toCents(dish.price);
    if (dishPriceCents === null || dishPriceCents < 0) {
      return jsonError("A selected dish has an invalid price", 400);
    }

    const requestedAddOns = Array.isArray(item.addOns) ? item.addOns : [];
    const addOns = [];
    let addOnsTotalCents = 0;

    for (const requested of requestedAddOns) {
      const addOnId = toPositiveInt(requested?.addOnId);
      const addOnQuantity = toPositiveInt(requested?.quantity) ?? 1;
      if (!addOnId || addOnQuantity > 100) {
        return jsonError("Invalid add-on selection", 400);
      }

      const dishAddOn = dish.addOns.find(
        (entry) => entry.addOnId === addOnId && !entry.addOn.isDeleted
      );
      if (!dishAddOn) {
        return jsonError("An add-on is not available for the selected dish", 400);
      }

      const addOnPriceCents = toCents(dishAddOn.addOn.price);
      const addOnLineCents = multiplyCents(dishAddOn.addOn.price, addOnQuantity);
      if (addOnPriceCents === null || addOnLineCents === null) {
        return jsonError("An add-on has an invalid price", 400);
      }

      addOnsTotalCents += addOnLineCents;
      if (!Number.isSafeInteger(addOnsTotalCents)) {
        return jsonError("Order total is too large", 400);
      }

      addOns.push({
        addOnId: dishAddOn.addOnId,
        name: dishAddOn.addOn.name,
        quantity: addOnQuantity,
        price: fromCents(addOnPriceCents),
      });
    }

    const requestedGroups = Array.isArray(item.modifiers) ? item.modifiers : [];
    const modifierSelections = [];
    const selectedGroupIds = new Set<number>();
    let modifiersTotalCents = 0;

    for (const requestedGroup of requestedGroups) {
      const groupId = toPositiveInt(requestedGroup?.groupId);
      if (!groupId) return jsonError("Invalid modifier group", 400);
      if (selectedGroupIds.has(groupId)) {
        return jsonError("A modifier group cannot be selected more than once", 400);
      }
      selectedGroupIds.add(groupId);

      const dishGroup = dish.modifierGroups.find(
        (entry) => entry.modifierGroupId === groupId && !entry.modifierGroup.isDeleted
      );
      if (!dishGroup) {
        return jsonError("A modifier group is not available for the selected dish", 400);
      }

      const options = Array.isArray(requestedGroup.options) ? requestedGroup.options : [];
      if (options.length > 50) return jsonError("Too many modifier options", 400);

      const minSelect = Math.max(0, Number(dishGroup.modifierGroup.minSelect) || 0);
      const maxSelect = Math.max(0, Number(dishGroup.modifierGroup.maxSelect) || 0);
      const requiredMinimum = dishGroup.modifierGroup.required
        ? Math.max(1, minSelect)
        : minSelect;
      if (options.length < requiredMinimum) {
        return jsonError(
          `Modifier group "${dishGroup.modifierGroup.name}" requires at least ${requiredMinimum} selection(s)`,
          400
        );
      }
      if (maxSelect > 0 && options.length > maxSelect) {
        return jsonError(
          `Modifier group "${dishGroup.modifierGroup.name}" allows at most ${maxSelect} selection(s)`,
          400
        );
      }

      for (const requestedOption of options) {
        const optionId = toPositiveInt(
          requestedOption?.modifierOptionId
        );
        const optionQuantity = toPositiveInt(requestedOption?.quantity) ?? 1;
        if (!optionId || optionQuantity > 100) {
          return jsonError("Invalid modifier option", 400);
        }

        const option = dishGroup.modifierGroup.options.find(
          (entry) => entry.id === optionId && !entry.isDeleted
        );
        if (!option) {
          return jsonError("A modifier option is not available for the selected dish", 400);
        }

        const modifierPriceCents = toCents(option.price);
        const modifierLineCents = multiplyCents(option.price, optionQuantity);
        if (modifierPriceCents === null || modifierLineCents === null) {
          return jsonError("A modifier option has an invalid price", 400);
        }

        modifiersTotalCents += modifierLineCents;
        if (!Number.isSafeInteger(modifiersTotalCents)) {
          return jsonError("Order total is too large", 400);
        }

        modifierSelections.push({
          modifierOptionId: option.id,
          modifierGroupId: dishGroup.modifierGroupId,
          quantity: optionQuantity,
          price: fromCents(modifierPriceCents),
          name: option.name,
        });
      }
    }

    for (const entry of dish.modifierGroups) {
      if (entry.modifierGroup.isDeleted) continue;
      const minSelect = Math.max(0, Number(entry.modifierGroup.minSelect) || 0);
      const mustSelect = entry.modifierGroup.required ? Math.max(1, minSelect) : minSelect;
      if (mustSelect > 0 && !selectedGroupIds.has(entry.modifierGroupId)) {
        return jsonError(
          `Modifier group "${entry.modifierGroup.name}" requires a selection`,
          400
        );
      }
    }

    const dishLineCents = multiplyCents(dish.price, quantity);
    if (dishLineCents === null) {
      return jsonError("Order total is too large", 400);
    }

    const totalPriceCents = dishLineCents + addOnsTotalCents + modifiersTotalCents;
    orderTotalCents += totalPriceCents;
    if (!Number.isSafeInteger(totalPriceCents) || !Number.isSafeInteger(orderTotalCents)) {
      return jsonError("Order total is too large", 400);
    }

    processedItems.push({
      dish: { connect: { id: dish.id } },
      name: dish.name,
      quantity,
      basePrice: fromCents(dishPriceCents),
      addOnsTotal: fromCents(addOnsTotalCents),
      totalPrice: fromCents(totalPriceCents),
      note,
      addOns: { create: addOns },
      modifierSelections: {
        create: modifierSelections.map((selection) => ({
          modifierOption: { connect: { id: selection.modifierOptionId } },
          modifierGroup: { connect: { id: selection.modifierGroupId } },
          quantity: selection.quantity,
        })),
      },
    });
  }

  if (!Number.isSafeInteger(orderTotalCents) || orderTotalCents < 0) {
    return jsonError("Invalid order total", 400);
  }

  try {
    const newOrder = await prisma.$transaction(
      async (tx) => {
        let visitId: number;
        // Set when the order is attached to an already-open visit; its status
        // must be recomputed after the order is written.
        let lockedVisit: LockedVisitRow | null = null;

        if (type === "dine_in") {
          const table = await lockTable(tx, parsedTableId!, restaurantId);
          if (!table) {
            throw new Error("TABLE_NOT_FOUND");
          }

          const existingVisit = await findOpenVisitForTable(
            tx,
            parsedTableId!,
            restaurantId
          );

          if (existingVisit && !["active", "billing"].includes(existingVisit.status)) {
            // The table still has an open visit that is already paid (the table
            // has not been released yet). Orders must not be added to it.
            throw new Error("TABLE_OCCUPIED");
          }

          if (existingVisit) {
            visitId = existingVisit.id;
            lockedVisit = existingVisit;
          } else {
            const newVisit = await tx.visit.create({
              data: {
                tableId: parsedTableId,
                restaurantId,
                startedAt: new Date(),
                type: "dine_in",
              },
              select: { id: true },
            });
            visitId = newVisit.id;

            await tx.table.update({
              where: { id: parsedTableId! },
              data: { status: "on_dine" },
            });
          }
        } else {
          const newVisit = await tx.visit.create({
            data: { restaurantId, startedAt: new Date(), type: "delivery" },
            select: { id: true },
          });
          visitId = newVisit.id;
        }

        const createdOrder = await tx.order.create({
          data: {
            type,
            status: "ordered",
            guests: parsedGuests,
            total: fromCents(orderTotalCents),
            offlineId: normalizedOfflineId,
            ...(type === "dine_in" ? { tableId: parsedTableId } : {}),
            visitId,
            userId: effectiveUserId,
            restaurantId,
            items: { create: processedItems },
          },
          include: ORDER_INCLUDE,
        });

        // A new line reopens a visit that had already moved to billing.
        if (lockedVisit) {
          await syncVisitStatusFromOrders(tx, lockedVisit, restaurantId);

          // `createdOrder.visit` was loaded before the recomputation, so reload
          // the order to return the authoritative visit status as well.
          const refreshed = await tx.order.findFirst({
            where: { id: createdOrder.id, restaurantId },
            include: ORDER_INCLUDE,
          });
          if (refreshed) return refreshed;
        }

        return createdOrder;
      },
      { timeout: 30_000, maxWait: 10_000 }
    );

    await broadcastToTenant(restaurantId, "order-placed", {
      order: toRealtimeOrder(newOrder),
    });

    return jsonSuccess<CreateOrderResponse>({ order: newOrder }, { status: 201 });
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };
    if (err?.code === "P2002" && normalizedOfflineId) {
      const existing = await findExistingOrder(restaurantId, normalizedOfflineId);
      if (existing) {
        return jsonSuccess<CreateOrderResponse>({ order: existing, idempotent: true });
      }
    }

    if (err?.message === "TABLE_NOT_FOUND") {
      return jsonError("Table not found in this restaurant", 400);
    }

    if (err?.message === "TABLE_OCCUPIED") {
      return jsonError(
        "This table has a paid visit that has not been released yet.",
        409
      );
    }

    if (err?.code === "23505" || err?.message?.includes("Visit_one_open_per_table_key")) {
      return jsonError("This table was just occupied by another order. Please retry.", 409);
    }

    console.error("Order create error:", error);
    return jsonError("Failed to create order", 500);
  }
}
