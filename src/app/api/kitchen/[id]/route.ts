import { NextRequest } from "next/server";
import prisma, {
  TRANSACTION_OPTIONS,
  isRetryableTransactionError,
} from "@/lib/prisma";
import { canTransitionOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeOrder } from "@/lib/realtime-payloads";
import { lockOrder, lockTable, lockVisit, syncVisitStatusFromOrders } from "@/lib/visit-service";
import { consumeStockForOrder } from "@/lib/stock-consumption";
import { Prisma } from "@prisma/client";
import type {
  KitchenOrdersResponse,
  UpdateKitchenOrderRequest,
  UpdateKitchenOrderResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter", "kitchen"];
const KITCHEN_STATUSES = new Set(["preparing", "ready"]);

const ORDER_INCLUDE = {
  items: {
    where: { isVoided: false },
    include: {
      dish: true,
      modifierSelections: { include: { modifierOption: true } },
      addOns: true,
    },
  },
  table: true,
  user: { select: { id: true, name: true, role: true } },
} satisfies Prisma.OrderInclude;

export { GET } from "../route";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;
  const { restaurantId } = context;

  const { id: paramId } = await params;
  const orderId = toPositiveInt(paramId);
  if (!orderId) return jsonError("Invalid orderId", 400);

  let body: Partial<UpdateKitchenOrderRequest>;
  try {
    body = (await request.json()) as Partial<UpdateKitchenOrderRequest>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const { status } = body;
  if (!status || !KITCHEN_STATUSES.has(status)) {
    return jsonError("Invalid status", 400);
  }

  // Read-ahead only to learn which table to lock first. The authoritative
  // state is always re-read under lock inside the transaction.
  const existingOrder = await prisma.order.findFirst({
    where: { id: orderId, restaurantId },
    select: {
      id: true,
      status: true,
      visitId: true,
      visit: { select: { status: true, tableId: true } },
    },
  });

  if (!existingOrder) {
    return jsonError("Order not found or access denied", 404);
  }

  if (
    existingOrder.visit &&
    ["paid", "closed"].includes(existingOrder.visit.status)
  ) {
    return jsonError("Cannot change orders on a paid or closed visit", 400);
  }

  // Idempotent replay: the kitchen may double-tap or retry after a timeout.
  if (existingOrder.status === status) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, restaurantId },
      include: ORDER_INCLUDE,
    });
    if (!order) return jsonError("Order not found", 404);
    return jsonSuccess<UpdateKitchenOrderResponse>(order);
  }

  if (!canTransitionOrder(existingOrder.status, status)) {
    return jsonError(`Cannot change order from ${existingOrder.status} to ${status}`, 400);
  }

  try {
    await prisma.$transaction(async (tx) => {
      const tableId = existingOrder.visit?.tableId ?? null;

      // Consistent lock order across every order mutation: Table -> Order -> Visit.
      if (tableId) {
        const table = await lockTable(tx, tableId, restaurantId);
        if (!table) throw new Error("TABLE_NOT_FOUND");
      }

      const lockedOrder = await lockOrder(tx, orderId, restaurantId);
      if (!lockedOrder) throw new Error("ORDER_NOT_FOUND");

      // Another request may have completed the same transition while we waited
      // for the lock. That is success, not a conflict.
      if (lockedOrder.status === status) return;

      if (!canTransitionOrder(lockedOrder.status, status)) {
        throw new Error("STATUS_CONFLICT");
      }

      let lockedVisit = null;
      if (lockedOrder.visitId) {
        lockedVisit = await lockVisit(tx, lockedOrder.visitId, restaurantId);
        if (lockedVisit && ["paid", "closed"].includes(lockedVisit.status)) {
          throw new Error("VISIT_CLOSED");
        }
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status },
      });

      // Ingredients leave stock when the kitchen finishes the ticket. The
      // helper is idempotent, so a retry cannot deduct the same order twice.
      if (status === "ready") {
        await consumeStockForOrder(tx, {
          restaurantId,
          orderId,
          userId: Number(context.user.id),
        });
      }

      // preparing/ready never completes a visit, but keeping the visit derived
      // in one place prevents the status from drifting if this ever changes.
      if (lockedVisit) {
        await syncVisitStatusFromOrders(tx, lockedVisit, restaurantId);
      }
    }, TRANSACTION_OPTIONS);

    const order = await prisma.order.findFirst({
      where: { id: orderId, restaurantId },
      include: ORDER_INCLUDE,
    });

    if (!order) {
      return jsonError("Order not found", 404);
    }

    await broadcastToTenant(restaurantId, "order-status-update", {
      order: toRealtimeOrder(order),
      orderId: order.id,
      status: order.status,
    });

    return jsonSuccess<UpdateKitchenOrderResponse>(order);
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "ORDER_NOT_FOUND" || err?.message === "TABLE_NOT_FOUND") {
      return jsonError("Order not found or access denied", 404);
    }
    if (err?.message === "VISIT_CLOSED") {
      return jsonError("Cannot change orders on a paid or closed visit", 400);
    }
    if (err?.message === "STATUS_CONFLICT") {
      return jsonError("Order status changed concurrently; refresh and retry", 409);
    }
    if (isRetryableTransactionError(error)) {
      return jsonError("Updating the order timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }
    console.error("Failed to update order status", error);
    return jsonError("Failed to update order", 500);
  }
}
