import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";


export async function PATCH(req, { params }) {
  const id = await parseInt(params.id);
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];
 
  if (!session) {
  return new Response("Unauthorized", { status: 403 });
}
if (!allowedRoles.includes(session?.user?.role)) {
  return new Response("Unauthorized", { status: 403 });
}
  if (!id) {
    return new Response("Missing orderId", { status: 400 });
  }

  try {
    const order = await prisma.order.update({
      where: { id },
      data: { status: "confirmed" },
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
        user: {
          select: {
            id: true,
            name: true,
            role: true
          }
        },
      },
    });



    return new Response(JSON.stringify(order), { status: 200 });
  } catch (error) {
    console.error("Failed to update order status", error);
    return new Response("Failed to update order", { status: 500 });
  }
}
