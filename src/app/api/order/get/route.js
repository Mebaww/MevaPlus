import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: {
          notIn: ["completed", "cancelled", "served"],
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        items: {
          include: {
            modifierSelections: {
              include: {
                modifierGroup: true,
                modifierOption: true,
              }
            },
          
            addOns: {
              include: {
                addOn: true,
              },
            },
          },
        },
        user: {
          select: {
          id: true,
          name: true,
          role: true,   
          }
        },
        table: {
          select: {
            name: true,
            status: true,
          },
        },
        visit: true

      },
    });
    return new Response(JSON.stringify(orders), { status: 200 });
  } catch (error) {
    console.error("Failed to fetch orders", error);
    return new Response("Failed to fetch orders", { status: 500 });
  }
}
