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
      select: { restaurantId: true },
    });

    if (!visit || visit.restaurantId !== restaurantId) {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

     if(newStatus ===  "served"){
      const visitUpdate = await prisma.visit.update({
        where: { id: visitId },
        data: { status: "billing" },
      })
     }
    // Update order and return full structure
    const updatedOrder = await prisma.order.update({
      where: {
        id: orderId,
        visitId: visitId, // enforce visit scope here
      },
      data: { status: newStatus },
      include: {
        items: {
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

    return NextResponse.json(updatedOrder, { status: 200 });
  } catch (err) {
    console.error("Failed to update order status:", err);
    return NextResponse.json(
      { error: "Failed to update order status" },
      { status: 500 }
    );
  }
}
