import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const restaurantId = session.user.restaurantId;
  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);

  if (!id || isNaN(id)) {
    return NextResponse.json({ error: "Missing or invalid orderId" }, { status: 400 });
  }

  try {
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findFirst({
        where: { id, restaurantId },
      });

      if (!existingOrder) {
        throw new Error("Order not found");
      }

      const order = await tx.order.update({
        where: { id },
        data: { status: "served" },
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

      if (order.tableId) {
        await tx.visit.updateMany({
          where: {
            tableId: order.tableId,
            restaurantId,
            endedAt: null,
          },
          data: {
            status: "billing",
          },
        });
      }

      return order;
    });

    return NextResponse.json(updatedOrder, { status: 200 });
  } catch (error) {
    console.error("Failed to update order status", error);
    if (error.message === "Order not found") {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}

