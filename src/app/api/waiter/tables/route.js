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
    return NextResponse.json({ tables: [], visits: [], globalAddOns: [] }, { status: 401 });
  }

  try {
    const [tables, visits, globalAddOns] = await Promise.all([
      prisma.table.findMany({
        where: { restaurantId, isDeleted: false },
        orderBy: { id: "asc" },
        select: {
          id: true,
          name: true,
          seats: true,
          shape: true,
          status: true,
        },
      }),
      prisma.visit.findMany({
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
                        where: { isDeleted: false },
                        include: { options: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      prisma.addOn.findMany({
        where: {
          restaurantId,
          isDeleted: false,
          dishId: null, // Fetch only global add-ons
        },
        select: {
          id: true,
          name: true,
          price: true,
        },
      }),
    ]);

    return NextResponse.json({ tables, visits, globalAddOns });
  } catch (error) {
    console.error("Error fetching data:", error);
    return NextResponse.json(
      { tables: [], visits: [], globalAddOns: [] },
      { status: 500 }
    );
  }
}
