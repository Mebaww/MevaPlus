
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);
 const allowedRoles = ["cashier", "owner", "manager", "waiter"];
 
  if (!session) {
  return new Response("Unauthorized", { status: 403 });
}
if (!allowedRoles.includes(session?.user?.role)) {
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

    const updatedOrder = await prisma.$transaction(async (tx) => {
      // Find the order to get visitId and tableId
      const orderToCancel = await tx.order.findUnique({
        where: { id: orderId },
        select: { visitId: true, tableId: true },
      });

      if (!orderToCancel?.visitId) {
        throw new Error("Order not found or visitId is missing");
      }

      const { visitId, tableId } = orderToCancel;

      // 1. Update the order status to cancelled
      const cancelledOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: "cancelled" },
      });

      // 2. Mark all order items as voided (isVoided = true)
      await tx.orderItem.updateMany({
        where: { orderId },
        data: { isVoided: true },
      });
      
      // 3. Check if all orders for this visit are now complete or cancelled
      const allOrdersInVisit = await tx.order.findMany({
        where: { visitId },
      });

      const hasIncompleteOrders = allOrdersInVisit.some(
        (order) => order.status !== "completed" && order.status !== "cancelled"
      );

      // 4. If all orders are complete, update the table and visit
      if (!hasIncompleteOrders) {
        await tx.table.update({
          where: { id: tableId },
          data: {
            status: "available",
            orderId: null, // Clear the orderId
          },
        });

        await tx.visit.update({
          where: { id: visitId },
          data: { endedAt: new Date() },
        });
      }

      return cancelledOrder;
    });
    return NextResponse.json(updatedOrder, { status: 200 });

  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}