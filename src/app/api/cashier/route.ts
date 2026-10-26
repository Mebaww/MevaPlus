import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import type { CashierVisitsResponse } from "@/types/api-contracts";

export async function GET() {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  try {
    const visits = await prisma.visit.findMany({
      where: {
        restaurantId,
        status: { in: ["active", "paid", "billing"] },
      },
      include: {
        orders: {
          where: { status: { in: ["ordered", "preparing", "served", "ready"] } },
          include: {
            items: {
              where: { isVoided: false },
            },
            user: { select: { name: true } },
          },
          orderBy: { id: "desc" },
        },
        table: true,
      },
      orderBy: { id: "desc" },
    });

    const ongoingVisits = visits.filter((v) => v.status === "active" || v.status === "paid");
    const billingVisits = visits.filter((v) => v.status === "billing");

    return jsonSuccess<CashierVisitsResponse>({ ongoingVisits, billingVisits });
  } catch (err) {
    console.error("Failed to fetch cashier visits:", err);
    return jsonError("Failed to fetch visits", 500);
  }
}
