import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";

interface CompleteVisitRequestBody {
  visitId?: number;
  orderId?: number;
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(["cashier", "owner", "manager"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  try {
    const body = (await req.json()) as CompleteVisitRequestBody;
    let visitId = toPositiveInt(body.visitId) ?? undefined;
    const orderId = toPositiveInt(body.orderId) ?? undefined;

    // Support offline sync when only orderId is provided
    if (!visitId && orderId) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { visitId: true, restaurantId: true },
      });
      if (order && order.restaurantId === restaurantId && order.visitId) {
        visitId = order.visitId;
      }
    }

    if (!visitId) {
      return jsonError("Missing visitId", 400);
    }

    // Fetch the visit with tenant validation
    const visit = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId },
      include: {
        orders: {
          where: {
            status: { not: "cancelled" },
          },
        },
        table: true,
      },
    });

    if (!visit) {
      return jsonError("Visit not found", 404);
    }

    // Validate visit status
    if (visit.status === "closed") {
      return jsonError("Visit is already closed", 400);
    }

    if (visit.status !== "paid") {
      return jsonError("Visit must be marked as paid before closing", 400);
    }

    // Complete in a single atomic transaction. The conditional update prevents
    // two concurrent requests from closing the same visit twice.
    const updatedVisit = await prisma.$transaction(async (tx) => {
      const claimed = await tx.visit.updateMany({
        where: { id: visitId, restaurantId, status: "paid" },
        data: { status: "closed", endedAt: new Date() },
      });

      if (claimed.count === 0) {
        const error = new Error("VISIT_NOT_PAYABLE");
        (error as unknown as { code: string }).code = "VISIT_NOT_PAYABLE";
        throw error;
      }

      await tx.order.updateMany({
        where: {
          visitId,
          restaurantId,
          status: { not: "cancelled" },
        },
        data: { status: "completed" },
      });

      if (visit.table) {
        await tx.table.update({
          where: { id: visit.table.id },
          data: { status: "available" },
        });
      }

      return tx.visit.findUnique({
        where: { id: visitId },
        include: {
          table: true,
          orders: {
            where: {
              status: { not: "cancelled" },
            },
            include: {
              items: {
                where: { isVoided: false },
              },
            },
          },
        },
      });
    });

    return jsonSuccess({ visit: updatedVisit });
  } catch (error: unknown) {
    console.error("Visit complete error:", error);

    const err = error as { code?: string };
    if (err.code === "P2025") {
      return jsonError("Visit not found", 404);
    }

    if (err.code === "VISIT_NOT_PAYABLE") {
      return jsonError("Visit must be marked as paid before closing", 409);
    }

    return jsonError("Failed to complete visit", 500);
  }
}
