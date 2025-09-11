import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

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
        { success: false, error: "Missing Order ID" },
        { status: 400 }
      );
    }
    // Use a transaction to ensure all updates succeed or fail together
    const updatedOrder = await prisma.$transaction(async (tx) => {
      // Find the order to get its visitId and tableId
      const orderToUpdate = await tx.order.findUnique({
        where: { id: orderId },
        select: { visitId: true, tableId: true, status: true },
      });

      if (!orderToUpdate) {
        return null; // Return null if the order does not exist
      }
      
      // Check if the order's current status is "on_dine" before proceeding
      if (orderToUpdate.status !== "on_dine") {
        throw new Error("Order status must be 'on_dine' to be completed.");
      }

      const { visitId, tableId } = orderToUpdate;

      // Update the status of the specific order that was passed in
      const finalOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: "completed" },
      });

      // Check if all other orders for this visit are now also completed or cancelled
      const allOrdersInVisit = await tx.order.findMany({
        where: { visitId },
      });

      const hasIncompleteOrders = allOrdersInVisit.some(
        (order) => order.status !== "completed" && order.status !== "cancelled"
      );

      // If all orders are complete, update the table and visit
      if (!hasIncompleteOrders && tableId) {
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

      return finalOrder;
    });

    if (!updatedOrder) {
      return NextResponse.json(
        { success: false, error: "Order not found or not in 'on_dine' status." },
        { status: 404 }
      );
    }
    
    // Return the single updated order object
    return NextResponse.json(updatedOrder, { status: 200 });

  } catch (error) {
    console.error("Order complete error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}