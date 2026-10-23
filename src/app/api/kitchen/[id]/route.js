import prisma from "@/lib/prisma";
import { canTransitionOrder } from "@/lib/order-status";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";



export async function GET() {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter", "kitchen"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  try{
      const kitchenOrders = await prisma.order.findMany({
    where: {
      restaurantId,
      status: { in: ["ordered", "preparing", "ready"] },
    },
    include: {
      items: {
        include: {
          dish: true,
          modifierSelections: {
              include: {
              modifierOption: true,
              modifierGroup: true,
            },
          },
          addOns: true,
        },
      },
      table: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return jsonSuccess(kitchenOrders);
} catch (error) {
  return jsonError("Failed to fetch order", 500);
}
}
export async function PATCH(request, { params }) {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter", "kitchen"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  const { id: paramId } = await params;
  const orderId = toPositiveInt(paramId);
  if (!orderId) return jsonError("Invalid orderId", 400);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const { status } = body;
  if (!["preparing", "ready"].includes(status)) {
    return jsonError("Invalid status", 400);
  }

  try {
    const existingOrder = await prisma.order.findFirst({
      where: { id: orderId, restaurantId },
    });

    if (!existingOrder) {
      return jsonError("Order not found or access denied", 404);
    }

    if (!canTransitionOrder(existingOrder.status, status)) {
      return jsonError(`Cannot change order from ${existingOrder.status} to ${status}`, 400);
    }

    const transitioned = await prisma.order.updateMany({
      where: { id: orderId, restaurantId, status: existingOrder.status },
      data: { status },
    });

    if (transitioned.count === 0) {
      return jsonError("Order status changed concurrently; refresh and retry", 409);
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            dish: true,
            modifierSelections: {
              include: {
                modifierOption: true,
              },
            },
            addOns: true,
          },
        },
        table: true,
        user: {
          select: {
            name: true,
            personalPhone: true,
            role: true,
          },
        },
      },
    });

    return jsonSuccess(order);
  } catch (error) {
    console.error("Failed to update order status", error);
    return jsonError("Failed to update order", 500);
  }
}
