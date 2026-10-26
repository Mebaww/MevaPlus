import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import type { TablesResponse } from "@/types/api-contracts";

export async function GET() {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter"]);
  if (context.error) return context.error;

  const { restaurantId } = context;

  try {
    const [tablesRaw, visits, settings] = await Promise.all([
      prisma.table.findMany({
        where: { restaurantId, isDeleted: false },
        orderBy: { id: "asc" },
        include: {
          section: {
            select: {
              id: true,
              name: true,
              color: true,
              isDeleted: true,
              restaurantId: true,
            },
          },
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
            where: {
              status: { in: ["ordered", "preparing", "served", "ready"] },
            },
            select: {
              id: true,
              user: { select: { id: true, name: true } },
              total: true,
              createdAt: true,
              status: true,
              type: true,
              guests: true,
              restaurantId: true,
              visitId: true,
              userId: true,
              items: {
                include: {
                  modifierSelections: {
                    include: {
                      modifierOption: {
                        include: { modifierGroup: true },
                      },
                      modifierGroup: true,
                    },
                  },
                  addOns: {
                    select: {
                      id: true,
                      addOnId: true,
                      name: true,
                      quantity: true,
                      price: true,
                      addOn: true,
                    },
                  },
                  dish: true,
                },
              },
            },
          },
        },
      }),

      // Fetch settings only once
      prisma.restaurantSettings.findUnique({
        where: { restaurantId },
      }),
    ]);

    const tables = tablesRaw.map((table) => ({
      ...table,
      section: table.section && !table.section.isDeleted ? table.section : null,
    }));

    return jsonSuccess<TablesResponse>({ tables, visits, settings });
  } catch (error) {
    console.error("Error fetching data:", error);
    return jsonError("Failed to fetch table data", 500);
  }
}
