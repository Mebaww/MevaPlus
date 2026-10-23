import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { canTransitionOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { Prisma } from "@prisma/client";
import { OrderStatus } from "@/types/pos";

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

interface ManageOrderRequestBody {
  orderId?: number | string;
  visitId?: number | string;
  newStatus?: OrderStatus;
}

export async function PATCH(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body: ManageOrderRequestBody;
  try {
    body = (await req.json()) as ManageOrderRequestBody;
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
    where: { id: orderId, restaurantId: context.restaurantId },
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
      where: { id: orderId, restaurantId: context.restaurantId },
      include: ORDER_INCLUDE,
    });
    return jsonSuccess(order);
  }

  if (!canTransitionOrder(existingOrder.status, newStatus)) {
    return jsonError(
      `Cannot change order from ${existingOrder.status} to ${newStatus}`,
      400
    );
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          restaurantId: context.restaurantId,
          status: existingOrder.status,
        },
        data: { status: newStatus },
      });

      if (updated.count !== 1) throw new Error("STATUS_CONFLICT");

      if (newStatus === "served" && existingOrder.visitId) {
        await tx.visit.updateMany({
          where: {
            id: existingOrder.visitId,
            restaurantId: context.restaurantId,
            status: { notIn: ["paid", "closed"] },
          },
          data: { status: "billing" },
        });
      }

      if (newStatus === "cancelled") {
        await tx.orderItem.updateMany({
          where: { orderId },
          data: { isVoided: true },
        });

        if (existingOrder.visitId) {
          const remainingOrders = await tx.order.findMany({
            where: {
              visitId: existingOrder.visitId,
              restaurantId: context.restaurantId,
            },
            select: { status: true },
          });

          const allCancelled =
            remainingOrders.length > 0 &&
            remainingOrders.every((entry) => entry.status === "cancelled");

          if (allCancelled) {
            await tx.visit.updateMany({
              where: {
                id: existingOrder.visitId,
                restaurantId: context.restaurantId,
                status: { notIn: ["paid", "closed"] },
              },
              data: { status: "closed", endedAt: new Date() },
            });

            if (existingOrder.visit?.tableId) {
              await tx.table.update({
                where: { id: existingOrder.visit.tableId },
                data: { status: "available" },
              });
            }
          }
        }
      }

      return tx.order.findFirst({
        where: { id: orderId, restaurantId: context.restaurantId },
        include: ORDER_INCLUDE,
      });
    });

    return jsonSuccess(order);
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "STATUS_CONFLICT") {
      return jsonError("Order status changed. Refresh and try again.", 409);
    }
    console.error("Failed to update order status:", error);
    return jsonError("Failed to update order status", 500);
  }
}
