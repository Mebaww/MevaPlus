import { NextRequest } from "next/server";
import prisma, {
  TRANSACTION_OPTIONS,
  isRetryableTransactionError,
} from "@/lib/prisma";
import { canCancelOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import {
  closeVisitIfFullyCancelled,
  lockOrder,
  lockTable,
  lockVisit,
  syncVisitStatusFromOrders,
} from "@/lib/visit-service";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeOrder } from "@/lib/realtime-payloads";
import { Prisma } from "@prisma/client";
import type {
  CancelOrderRequest,
  CancelOrderResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];

const ORDER_INCLUDE = {
  items: {
    where: { isVoided: false },
    include: {
      dish: true,
      addOns: true,
      modifierSelections: { include: { modifierOption: true } },
    },
  },
  visit: true,
  table: true,
  user: { select: { id: true, name: true, role: true } },
} satisfies Prisma.OrderInclude;

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { restaurantId } = context;

  let body: Partial<CancelOrderRequest>;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const orderId = toPositiveInt(body?.orderId);
  if (!orderId) return jsonError("Invalid order ID", 400);

  // Read-ahead so the table lock can be taken before any other row lock.
  // The authoritative state is re-read under lock inside the transaction.
  const orderToCancel = await prisma.order.findFirst({
    where: { id: orderId, restaurantId },
    select: {
      id: true,
      status: true,
      visitId: true,
      visit: { select: { status: true, tableId: true } },
    },
  });

  if (!orderToCancel) return jsonError("Order not found", 404);
  if (orderToCancel.status === "cancelled") {
    return jsonSuccess<CancelOrderResponse>(null, {
      message: "Order is already cancelled",
    });
  }
  if (orderToCancel.visit && ["paid", "closed"].includes(orderToCancel.visit.status)) {
    return jsonError("Cannot cancel orders on a paid or closed visit", 400);
  }
  if (!canCancelOrder(orderToCancel.status)) {
    return jsonError(`Order in ${orderToCancel.status} status cannot be cancelled`, 400);
  }

  try {
    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const tableId = orderToCancel.visit?.tableId ?? null;

      // Consistent lock order: Table -> Order -> Visit.
      if (tableId) {
        const table = await lockTable(tx, tableId, restaurantId);
        if (!table) throw new Error("TABLE_NOT_FOUND");
      }

      const lockedOrder = await lockOrder(tx, orderId, restaurantId);
      if (!lockedOrder) throw new Error("ORDER_NOT_FOUND");
      if (lockedOrder.status === "cancelled") {
        return tx.order.findFirst({
          where: { id: orderId, restaurantId },
          include: ORDER_INCLUDE,
        });
      }
      if (!canCancelOrder(lockedOrder.status)) {
        throw new Error("INVALID_TRANSITION");
      }

      const visit = lockedOrder.visitId
        ? await lockVisit(tx, lockedOrder.visitId, restaurantId)
        : null;

      if (visit && ["paid", "closed"].includes(visit.status)) {
        throw new Error("VISIT_CLOSED");
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status: "cancelled" },
      });

      await tx.orderItem.updateMany({
        where: { orderId },
        data: { isVoided: true },
      });

      if (visit) {
        const closed = await closeVisitIfFullyCancelled(tx, visit, restaurantId);
        if (!closed) {
          // Remaining orders may all be served already, in which case the
          // visit belongs in billing even though this line was cancelled.
          await syncVisitStatusFromOrders(tx, visit, restaurantId);
        }
      }

      return tx.order.findFirst({
        where: { id: orderId, restaurantId },
        include: ORDER_INCLUDE,
      });
    }, TRANSACTION_OPTIONS);

    if (cancelledOrder) {
      await broadcastToTenant(restaurantId, "order-cancelled", {
        order: toRealtimeOrder(cancelledOrder),
        orderId,
      });
    }

    return jsonSuccess<CancelOrderResponse>(cancelledOrder);
  } catch (error: unknown) {
    const err = error as { message?: string; code?: string };
    if (err?.message === "ORDER_NOT_FOUND" || err?.message === "TABLE_NOT_FOUND") {
      return jsonError("Order not found", 404);
    }
    if (err?.message === "VISIT_CLOSED") {
      return jsonError("Cannot cancel orders on a paid or closed visit", 400);
    }
    if (err?.message === "INVALID_TRANSITION") {
      return jsonError("Order status changed. Refresh and try again.", 409);
    }
    if (isRetryableTransactionError(error)) {
      return jsonError("Cancel order timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }
    console.error("Cancel order failed:", error);
    return jsonError("Failed to cancel order", 500);
  }
}
