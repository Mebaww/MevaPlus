import { authOptions } from "@/lib/authOptions";
import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function PATCH(req) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const { orderId, newStatus, visitId } = await req.json();

    // Ensure the visit belongs to this restaurant
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      select: { restaurantId: true, tableId: true },
    });

    if (!visit || visit.restaurantId !== restaurantId) {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    // If served → move visit to billing
    if (newStatus === "served") {
      await prisma.visit.update({
        where: { id: visitId },
        data: { status: "billing" },
      });
    }

    // Update the order
    const updatedOrder = await prisma.order.update({
      where: {
        id: orderId,
        visitId: visitId, 
      },
      data: { status: newStatus },
      include: {
        items: {
          where: {isVoided: false},
          include: {
            dish: true,
            addOns: true,
            modifierSelections: true,
          },
        },
        table: true,
        user: {
          select: { name: true, role: true },
        },
      },
    });

    // If cancelled → check whether other orders exist
    if (newStatus === "cancelled") {
      const remainingOrders = await prisma.order.findMany({
        where: { visitId },
        select: { status: true },
      });

      const hasActiveOrders = remainingOrders.some(
        (o) => o.status !== "cancelled" && o.status !== "completed" 
      );

      // If no active orders remain → close visit + free table
      if (!hasActiveOrders) {
        await prisma.visit.update({
          where: { id: visitId },
          data: {
            endedAt: new Date(),
            status: "closed",
          },
        });

        if (visit.tableId) {
          await prisma.table.update({
            where: { id: visit.tableId },
            data: { status: "available" },
          });
        }
      }
    }

    return NextResponse.json(updatedOrder, { status: 200 });
  } catch (err) {
    console.error("Failed to update order status:", err);
    return NextResponse.json(
      { error: "Failed to update order status" },
      { status: 500 }
    );
  }
}
