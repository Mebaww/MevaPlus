import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import type { OrderListResponse } from "@/types/api-contracts";

export async function GET(_req: NextRequest) {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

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
              },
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
          },
        },
        table: {
          select: {
            name: true,
            status: true,
          },
        },
        visit: true,
      },
    });
    return jsonSuccess<OrderListResponse>(orders);
  } catch (error) {
    console.error("Failed to fetch orders", error);
    return jsonError("Failed to fetch orders", 500);
  }
}
