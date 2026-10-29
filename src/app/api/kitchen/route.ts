import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import type { KitchenOrdersResponse } from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter", "kitchen"];

export async function GET() {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;
  const { restaurantId } = context;

  try {
    const kitchenOrders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: { in: ["ordered", "preparing", "ready"] },
      },
      include: {
        items: {
          where: { isVoided: false },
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

    return jsonSuccess<KitchenOrdersResponse>(kitchenOrders);
  } catch (error) {
    console.error("Failed to fetch kitchen orders", error);
    return jsonError("Failed to fetch order", 500);
  }
}
