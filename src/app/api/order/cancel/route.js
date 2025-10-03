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

    const updatedOrder = await prisma.$transaction(
      async (tx) => {
        // Find the order to cancel and its visit/table
        const orderToCancel = await tx.order.findUnique({
          where: { id: orderId },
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
              status: "closed", // optional, since you have VisitStatus enum
            },
          });

          if (tableId) {
            await tx.table.update({
              where: { id: tableId },
              data: { status: "available" },
            });
          }
        }

        // (Optional) If no active orders but some completed exist →
        // leave visit open until cashier marks as paid

        return cancelledOrder;
      },
      {
        timeout: 120_000, // max transaction time in ms (e.g., 2 minutes)
        maxWait: 20_000, // max wait for a free connection before failing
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
