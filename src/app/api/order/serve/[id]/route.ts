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
import { Prisma } from "@prisma/client";
import type { ServeOrderResponse } from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];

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

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { restaurantId } = context;

  const { id: paramId } = await params;
  const orderId = toPositiveInt(paramId);
  if (!orderId) return jsonError("Invalid order ID", 400);

  const existingOrder = await prisma.order.findFirst({
    where: { id: orderId, restaurantId },
    select: {
      id: true,
      status: true,
      visitId: true,
      visit: { select: { status: true, tableId: true } },
    },
  });

  if (!existingOrder) return jsonError("Order not found", 404);
  if (existingOrder.visit && ["paid", "closed"].includes(existingOrder.visit.status)) {
    return jsonError("Cannot serve orders on a paid or closed visit", 400);
  }

  // Idempotent replay: serving an already-served order is a no-op success.
  if (existingOrder.status === "served") {
    const order = await prisma.order.findFirst({
      where: { id: orderId, restaurantId },
      include: ORDER_INCLUDE,
    });
    if (!order) return jsonError("Order not found", 404);
    return jsonSuccess<ServeOrderResponse>(order);
  }

  if (!canTransitionOrder(existingOrder.status, "served")) {
    return jsonError(`Order in ${existingOrder.status} status cannot be served`, 400);
  }

  try {
    await prisma.$transaction(async (tx) => {
      const tableId = existingOrder.visit?.tableId ?? null;

      // Consistent lock order: Table -> Order -> Visit.
      if (tableId) {
        const table = await lockTable(tx, tableId, restaurantId);
        if (!table) throw new Error("TABLE_NOT_FOUND");
      }

      const lockedOrder = await lockOrder(tx, orderId, restaurantId);
      if (!lockedOrder) throw new Error("ORDER_NOT_FOUND");

      if (lockedOrder.status === "served") return;

      if (!canTransitionOrder(lockedOrder.status, "served")) {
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
        data: { status: "served" },
      });

      // Only move the visit to billing when *every* live order is served; a
      // partial serve must not present the table as ready to pay.
      if (lockedVisit) {
        await syncVisitStatusFromOrders(tx, lockedVisit, restaurantId);
      }
    }, TRANSACTION_OPTIONS);

    const order = await prisma.order.findFirst({
      where: { id: orderId, restaurantId },
      include: ORDER_INCLUDE,
    });

    if (order) {
      await broadcastToTenant(restaurantId, "order-served", {
        order: toRealtimeOrder(order),
        orderId: order.id,
      });
    }

    return jsonSuccess<ServeOrderResponse>(order);
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "ORDER_NOT_FOUND" || err?.message === "TABLE_NOT_FOUND") {
      return jsonError("Order not found", 404);
    }
    if (err?.message === "VISIT_CLOSED") {
      return jsonError("Cannot serve orders on a paid or closed visit", 400);
    }
    if (err?.message === "STATUS_CONFLICT") {
      return jsonError("Order status changed. Refresh and try again.", 409);
    }
    if (isRetryableTransactionError(error)) {
      return jsonError("Serving the order timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }
    console.error("Failed to serve order:", error);
    return jsonError("Failed to update order", 500);
  }
}
