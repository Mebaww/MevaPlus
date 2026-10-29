import { NextRequest } from "next/server";
import prisma, {
  TRANSACTION_OPTIONS,
  isRetryableTransactionError,
} from "@/lib/prisma";
import { canTransitionOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { Prisma } from "@prisma/client";
import {
  closeVisitIfFullyCancelled,
  lockOrder,
  lockTable,
  lockVisit,
  syncVisitStatusFromOrders,
} from "@/lib/visit-service";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeOrder } from "@/lib/realtime-payloads";
import type {
  ManageOrderRequest,
  ManageOrderResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager"];
const ALLOWED_STATUSES = new Set<string>(["preparing", "ready", "served", "cancelled"]);

const ORDER_INCLUDE = {
  items: {
    where: { isVoided: false },
    include: {
      dish: true,
      addOns: true,
      modifierSelections: true,
    },
  },
  table: true,
  user: { select: { name: true, role: true } },
} satisfies Prisma.OrderInclude;

export async function PATCH(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { restaurantId } = context;

  let body: Partial<ManageOrderRequest>;
  try {
    body = (await req.json()) as Partial<ManageOrderRequest>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const orderId = toPositiveInt(body?.orderId);
  const requestedVisitId = body?.visitId === undefined ? null : toPositiveInt(body.visitId);
  const newStatus = body?.newStatus;

  if (!orderId) return jsonError("Invalid order ID", 400);
  if (!newStatus || !ALLOWED_STATUSES.has(newStatus)) {
    return jsonError("Invalid order status", 400);
  }

  const existingOrder = await prisma.order.findFirst({
    where: { id: orderId, restaurantId },
    include: { visit: { select: { id: true, status: true, tableId: true } } },
  });

  if (!existingOrder) return jsonError("Order not found", 404);
  if (requestedVisitId && requestedVisitId !== existingOrder.visitId) {
    return jsonError("Order does not belong to this visit", 400);
  }
  if (existingOrder.visit && ["paid", "closed"].includes(existingOrder.visit.status)) {
    return jsonError("Cannot change orders on a paid or closed visit", 400);
  }

  if (existingOrder.status === newStatus) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, restaurantId },
      include: ORDER_INCLUDE,
    });
    return jsonSuccess<ManageOrderResponse>(order);
  }

  if (!canTransitionOrder(existingOrder.status, newStatus)) {
    return jsonError(
      `Cannot change order from ${existingOrder.status} to ${newStatus}`,
      400
    );
  }

  const tableId = existingOrder.visit?.tableId ?? null;

  try {
    const order = await prisma.$transaction(async (tx) => {
      // Consistent lock order across every mutation path: Table -> Order -> Visit.
      if (tableId) {
        const table = await lockTable(tx, tableId, restaurantId);
        if (!table) throw new Error("TABLE_NOT_FOUND");
      }

      const lockedOrder = await lockOrder(tx, orderId, restaurantId);
      if (!lockedOrder) throw new Error("ORDER_NOT_FOUND");
      if (!canTransitionOrder(lockedOrder.status, newStatus)) {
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
        data: { status: newStatus },
      });

      if (newStatus === "served" && lockedVisit) {
        if (!["paid", "closed"].includes(lockedVisit.status)) {
          await tx.visit.update({
            where: { id: lockedVisit.id },
            data: { status: "billing" },
          });
        }
      }

      if (newStatus === "cancelled") {
        await tx.orderItem.updateMany({
          where: { orderId },
          data: { isVoided: true },
        });

        if (lockedVisit) {
          const closed = await closeVisitIfFullyCancelled(
            tx,
            lockedVisit,
            restaurantId
          );
          if (!closed) {
            await syncVisitStatusFromOrders(tx, lockedVisit, restaurantId);
          }
        }
      } else if (lockedVisit) {
        // `billing` only when every live order on the visit is served.
        await syncVisitStatusFromOrders(tx, lockedVisit, restaurantId);
      }

      return tx.order.findFirst({
        where: { id: orderId, restaurantId },
        include: ORDER_INCLUDE,
      });
    }, TRANSACTION_OPTIONS);

    if (order) {
      if (newStatus === "cancelled") {
        await broadcastToTenant(restaurantId, "order-cancelled", {
          order: toRealtimeOrder(order),
          orderId,
        });
      } else {
        await broadcastToTenant(restaurantId, "order-status-update", {
          order: toRealtimeOrder(order),
          orderId,
          status: newStatus,
        });
      }
    }

    return jsonSuccess<ManageOrderResponse>(order);
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "ORDER_NOT_FOUND" || err?.message === "TABLE_NOT_FOUND") {
      return jsonError("Order not found", 404);
    }
    if (err?.message === "VISIT_CLOSED") {
      return jsonError("Cannot change orders on a paid or closed visit", 400);
    }
    if (err?.message === "STATUS_CONFLICT") {
      return jsonError("Order status changed. Refresh and try again.", 409);
    }
    if (isRetryableTransactionError(error)) {
      return jsonError("Updating the order timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }
    console.error("Failed to update order status:", error);
    return jsonError("Failed to update order status", 500);
  }
}
