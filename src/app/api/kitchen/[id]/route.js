import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";



export async function GET(req) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

 const allowedRoles = ["cashier", "owner", "manager", "waiter"];
 
  if (!session) {
  return new Response("Unauthorized", { status: 403 });
}
if (!allowedRoles.includes(session?.user?.role)) {
  return new Response("Unauthorized", { status: 403 });
}
  if (!["preparing", "ready"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }
  try{
      const kitchenOrders = await prisma.order.findMany({
    where: {
      businessId,
      status: { in: ["confirmed", "preparing", "ready"] },
    },
    include: {
      items: {
        include: {
          dish: true,
          modifierSelections: {
              include: {
              modifierOption: true,
              modifierGroup: true,
            },
          },
          addOns: true,
        },
      },
      table: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(kitchenOrders);
} catch (error) {
  return NextResponse.json({ error: "Failed to fetch order" }, { status: 500 });
}

}
export async function PATCH(request, { params }) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;
  const { status } = await request.json();
  const orderId = parseInt(params.id);

 const allowedRoles = ["cashier", "owner", "manager", "waiter"];
 
  if (!session) {
  return new Response("Unauthorized", { status: 403 });
}
if (!allowedRoles.includes(session?.user?.role)) {
  return new Response("Unauthorized", { status: 403 });
}
  if (!["preparing", "ready"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  try {
    //  Include nested data in the update response
    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
      
        items: {
          include: {
            dish: true,
            modifierSelections: {
                include: {
                    modifierOption: true,
                }
            },
            addOns: true,
          },
        },
        table: true,
        user: {
            select: {
                name: true,
                phone: true,
                role: true
            }
        },
      },
    });

    return NextResponse.json(order);
  } catch (error) {
    console.error("Failed to update order status", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
