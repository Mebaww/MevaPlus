import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Missing OrderID" },
        { status: 400 }
      );
    }

    const restaurantId = session.user.restaurantId;

    const updatedOrder = await prisma.$transaction(
      async (tx) => {
        // Find the order to cancel and verify restaurant ownership
        const orderToCancel = await tx.order.findFirst({
          where: { id: orderId, restaurantId },
          select: { id: true, visitId: true, tableId: true, status: true },
        });

        if (!orderToCancel) {
          throw new Error("Order not found");
        }

        const { visitId, tableId } = orderToCancel;

        // 1. Cancel this order
        const cancelledOrder = await tx.order.update({
          where: { id: orderId },
          data: { status: "cancelled" },
        });

        // 2. Void all items in the order
        await tx.orderItem.updateMany({
          where: { orderId },
          data: { isVoided: true },
        });

        // 3. Check all orders in the same visit
        const allOrders = await tx.order.findMany({
          where: { visitId },
          select: { status: true },
        });

        const hasActiveOrders = allOrders.some(
          (o) => o.status !== "cancelled" && o.status !== "completed"
        );

        const allCancelled = allOrders.every((o) => o.status === "cancelled");

        // 4. If ALL orders are cancelled → end visit + free table
        if (allCancelled) {
          await tx.visit.update({
            where: { id: visitId },
            data: {
              endedAt: new Date(),
              status: "closed",
            },
          });

          if (tableId) {
            await tx.table.update({
              where: { id: tableId },
              data: { status: "available" },
            });
          }
        }

        return cancelledOrder;
      },
      {
        timeout: 10_000,
        maxWait: 5_000,
      }
    );

    return NextResponse.json(updatedOrder, { status: 200 });
  } catch (err) {
    console.error("Cancel order failed:", err);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
