import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const id = parseInt(params.id);
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  if (!id) {
    return new Response("Missing orderId", { status: 400 });
  }

  try {
    const existingOrder = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            addOns: true,
          },
        },
      },
    });

    if (!existingOrder) {
      return new Response("Order not found", { status: 404 });
    }

    // Check if the order is an add-on order
    const isAddOnOrder = existingOrder.items.some(item => 
      item.addOns.length > 0 && item.basePrice === 0
    );

    let updatedOrder;

    if (isAddOnOrder) {
      // For add-on orders, we just confirm them
      updatedOrder = await prisma.order.update({
        where: { id },
        data: { status: "completed" },
        include: {
          items: {
            include: {
              dish: true,
              modifierSelections: { include: { modifierOption: true } },
              addOns: true,
            },
          },
          table: true,
          user: { select: { id: true, name: true, role: true } },
        },
      });
    } else {
      // For all other orders (main orders), we update status to confirmed
      updatedOrder = await prisma.order.update({
        where: { id },
        data: { status: "confirmed" },
        include: {
          items: {
            include: {
              dish: true,
              modifierSelections: { include: { modifierOption: true } },
              addOns: true,
            },
          },
          table: true,
          user: { select: { id: true, name: true, role: true } },
        },
      });
    }

    return NextResponse.json(updatedOrder, { status: 200 });
  } catch (error) {
    console.error("Failed to update order status", error);
    return new Response("Failed to update order", { status: 500 });
  }
}