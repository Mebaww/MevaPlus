import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { canCancelOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];

interface CancelOrderRequestBody {
  orderId?: number | string;
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body: CancelOrderRequestBody;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const orderId = toPositiveInt(body?.orderId);
  if (!orderId) return jsonError("Invalid order ID", 400);

  const orderToCancel = await prisma.order.findFirst({
    where: { id: orderId, restaurantId: context.restaurantId },
    select: {
      id: true,
      status: true,
      visitId: true,
      visit: { select: { status: true, tableId: true } },
    },
  });

  if (!orderToCancel) return jsonError("Order not found", 404);
  if (orderToCancel.status === "cancelled") {
    return jsonSuccess(null, { message: "Order is already cancelled" });
  }
  if (orderToCancel.visit && ["paid", "closed"].includes(orderToCancel.visit.status)) {
    return jsonError("Cannot cancel orders on a paid or closed visit", 400);
  }
  if (!canCancelOrder(orderToCancel.status)) {
    return jsonError(`Order in ${orderToCancel.status} status cannot be cancelled`, 400);
  }

  try {
    const cancelledOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          restaurantId: context.restaurantId,
          status: orderToCancel.status,
        },
        data: { status: "cancelled" },
      });
      if (updated.count !== 1) throw new Error("STATUS_CONFLICT");

      await tx.orderItem.updateMany({
        where: { orderId },
        data: { isVoided: true },
      });

      if (orderToCancel.visitId) {
        const allOrders = await tx.order.findMany({
          where: { visitId: orderToCancel.visitId, restaurantId: context.restaurantId },
          select: { status: true },
        });

        const allCancelled =
          allOrders.length > 0 && allOrders.every((order) => order.status === "cancelled");

        if (allCancelled) {
          await tx.visit.updateMany({
            where: {
              id: orderToCancel.visitId,
              restaurantId: context.restaurantId,
              status: { notIn: ["paid", "closed"] },
            },
            data: { status: "closed", endedAt: new Date() },
          });

          if (orderToCancel.visit?.tableId) {
            await tx.table.update({
              where: { id: orderToCancel.visit.tableId },
              data: { status: "available" },
            });
          }
        }
      }

      return tx.order.findFirst({
        where: { id: orderId, restaurantId: context.restaurantId },
      });
    });

    return jsonSuccess(cancelledOrder);
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "STATUS_CONFLICT") {
      return jsonError("Order status changed. Refresh and try again.", 409);
    }
    console.error("Cancel order failed:", error);
    return jsonError("Failed to cancel order", 500);
  }
}
