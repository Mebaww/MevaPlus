import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { canTransitionOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { Prisma } from "@prisma/client";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];

const ORDER_INCLUDE = {
  items: {
    include: {
      dish: true,
      modifierSelections: { include: { modifierOption: true } },
      addOns: true,
    },
  },
  table: true,
  user: true,
} satisfies Prisma.OrderInclude;

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const orderId = toPositiveInt(paramId);
  if (!orderId) return jsonError("Invalid order ID", 400);

  const existingOrder = await prisma.order.findFirst({
    where: { id: orderId, restaurantId: context.restaurantId },
    include: { visit: { select: { id: true, status: true } } },
  });

  if (!existingOrder) return jsonError("Order not found", 404);
  if (existingOrder.visit && ["paid", "closed"].includes(existingOrder.visit.status)) {
    return jsonError("Cannot serve orders on a paid or closed visit", 400);
  }
  if (!canTransitionOrder(existingOrder.status, "served")) {
    return jsonError(`Order in ${existingOrder.status} status cannot be served`, 400);
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          restaurantId: context.restaurantId,
          status: existingOrder.status,
        },
        data: { status: "served" },
      });
      if (updated.count !== 1) throw new Error("STATUS_CONFLICT");

      if (existingOrder.visitId) {
        await tx.visit.updateMany({
          where: {
            id: existingOrder.visitId,
            restaurantId: context.restaurantId,
            status: { notIn: ["paid", "closed"] },
          },
          data: { status: "billing" },
        });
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
    console.error("Failed to serve order:", error);
    return jsonError("Failed to update order", 500);
  }
}
