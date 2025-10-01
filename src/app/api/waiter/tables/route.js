import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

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
    return NextResponse.json({ tables: [], visits: [] }, { status: 401 });
  }

  try {
    const [tables, visits] = await Promise.all([
      prisma.table.findMany({
        where: { restaurantId, isDeleted: false },
        orderBy: { id: "asc" },
        include: {
          section: {
            where: { isDeleted: false },
            select: { id: true, name: true },
          },
        },
      }),
      // Fetch all active visits
      prisma.visit.findMany({
        where: {
          restaurantId,
          endedAt: null,
        },
        orderBy: { startedAt: "desc" },
        include: {
          table: true,
          orders: {
            where: {status: { in: ["ordered", "preparing", "served", "ready"] } },
            select: {
              id: true,
              user: {
                select: {
                  id: true,
                  name: true,
                },
              },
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
                      addOns: {
                        where: { addOn: { isDeleted: false } },
                        include: { addOn: true },
                      },
                      modifierGroups: {
                        where: { modifierGroup: { isDeleted: false } },
                        include: {
                          modifierGroup: { include: { options: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({ tables, visits });
  } catch (error) {
    console.error("Error fetching data:", error);
    return NextResponse.json({ tables: [], visits: [] }, { status: 500 });
  }
}
