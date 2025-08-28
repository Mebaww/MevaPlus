import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";


export async function PATCH(req, { params }) {
  const id = await parseInt(params.id);
  const session = await getServerSession(authOptions);
  if(!session || session?.user.role !== "cashier" || session?.user.role !== "owner" || session?.user.role !== "manager") {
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
        user: true,
      },
    });



    return new Response(JSON.stringify(order), { status: 200 });
  } catch (error) {
    console.error("Failed to update order status", error);
    return new Response("Failed to update order", { status: 500 });
  }
}
