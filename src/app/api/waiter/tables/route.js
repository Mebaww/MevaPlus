import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { fa } from "zod/v4/locales";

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
  if (!restaurantId) {
    return Response.json({ tables: [], visits: [] }, { status: 401 });
  }

  try {
    const tables = await prisma.table.findMany({
      where: { restaurantId, isDeleted: false },
      orderBy: { id: "asc" },
      select: {
        id: true,
        name: true,
        seats: true,
        shape: true,
        status: true,
      },
    });

    const visits = await prisma.visit.findMany({
      where: {
        restaurantId,
        endedAt: null,
      },
      orderBy: { startedAt: "desc" },
      include: {
        table: true,
        orders: {
          select: {
            id: true,
            user: true,
            total: true,
            createdAt: true,
            status: true,
            items: {
              include: {
                modifierSelections: {
                  include: {
                    modifierOption: {
                      include: {
                        modifierGroup: true,
                      },
                    },
                    modifierGroup: true,
                  },
                },
                addOns: {
                  include: {
                    addOn: true,
                  },
                },
                dish: {
                  include: {
                    directAddOns: true,
                    ModifierGroup: {
                      where: {isDeleted: false},
                      include: { options: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    return Response.json({ tables, visits });
  } catch (error) {
    return Response.json({ tables: [], visits: [] }, { status: 500 });
  }
}
