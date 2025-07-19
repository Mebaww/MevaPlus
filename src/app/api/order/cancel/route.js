import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(req) {
  try {
    const body = await req.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Missing OrderID" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Find the order to get visitId
      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: { visitId: true },
      });

      if (!order) {
        throw new Error("Order not found");
      }

      // Update order status to cancelled
      const cancelledOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: "cancelled" },
      });

      // Mark all order items as voided (isVoided = true)
      await tx.orderItem.updateMany({
        where: { orderId },
        data: { isVoided: true },
      });

      // Free up tables linked to this order
      await tx.table.updateMany({
        where: { orderId },
        data: {
          status: "available",
          orderId: null,
        },
      });

      // Update endedAt on the visit if visitId exists
      if (order.visitId) {
        await tx.visit.update({
          where: { id: order.visitId },
          data: { endedAt: new Date() },
        });
      }

      return cancelledOrder;
    });

    return NextResponse.json({ success: true, order: result });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
