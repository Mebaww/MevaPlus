import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

export async function GET(req) {
  const session = await getServerSession(authOptions);
   const businessId = session.user.businessId;
 const allowedRoles = ["cashier", "owner", "manager", "waiter"];
 
  if (!session) {
  return new Response("Unauthorized", { status: 403 });
}
if (!allowedRoles.includes(session?.user?.role)) {
  return new Response("Unauthorized", { status: 403 });
}
  const [allDishes, categories, orders] = await Promise.all([
    prisma.dish.findMany({
      where: { businessId, available: true },
      include: {
        category: true,
        directAddOns: true,
        ModifierGroup: {
          include: {
            options: true,
          },
        },
      },
    }),

    prisma.category.findMany({
      where: { businessId },
    }),

    prisma.order.findMany({
      where: {
        businessId,
        status: {
          notIn: ["completed", "cancelled", "on_dine"],
        },
      },
      include: {
        items: {
          include: {
            addOns: {
              include: {
                addOn: true,
              },
            },
          },
        },
        table: {
          select: {
            name: true,
            status: true,
          },
        },
      },
    }),
  ]);

  return Response.json({ allDishes, categories, orders });
}
