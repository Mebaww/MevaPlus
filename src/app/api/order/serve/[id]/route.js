import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

export async function PATCH(req, { params }) {
  const id = parseInt(params.id, 10);
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!id || isNaN(id)) {
    return new Response("Missing or invalid orderId", { status: 400 });
  }

  try {

    const existingOrder = await prisma.order.findUnique({
      where: { id },
    });

    if (!existingOrder) {
      return new Response("Order not found", { status: 404 });
    }

  
    const newStatus = existingOrder.type === "delivery" ? "completed" : "on_dine";

   
    const updatedOrder = await prisma.order.update({
      where: { id },
      data: { status: newStatus },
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
        user: true,
      },
    });

    // 4. If the order is a completed dine-in order, release the table
    if (updatedOrder.status === "completed" && updatedOrder.tableId) {
      await prisma.table.update({
        where: { id: updatedOrder.tableId },
        data: {
          status: "available",
          orderId: null,
        },
      });
     
      await prisma.visit.updateMany({
        where: {
          tableId: updatedOrder.tableId,
          endedAt: null,
        },
        data: {
          endedAt: new Date(),
        },
      });
    }

    return new Response(JSON.stringify(updatedOrder), { status: 200 });
  } catch (error) {
    console.error("Failed to update order status", error);
    return new Response("Failed to update order", { status: 500 });
  }
}