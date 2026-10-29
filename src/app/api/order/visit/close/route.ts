import { NextRequest } from "next/server";
import prisma, {
  TRANSACTION_OPTIONS,
  isRetryableTransactionError,
} from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { lockTable, lockVisit, releaseTableIfIdle } from "@/lib/visit-service";
import { consumeStockForOrder } from "@/lib/stock-consumption";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeVisit } from "@/lib/realtime-payloads";
import type {
  CloseVisitRequest,
  CloseVisitResponse,
} from "@/types/api-contracts";

export async function PATCH(req: NextRequest) {
  const context = await requireTenant(["waiter", "cashier", "owner", "manager"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  let body: Partial<CloseVisitRequest>;
  try {
    body = (await req.json()) as Partial<CloseVisitRequest>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const visitId = toPositiveInt(body.visitId);
  if (!visitId) return jsonError("Missing or invalid visitId", 400);

  try {
    // Read-ahead for the table id so the table lock can be acquired first.
    const snapshot = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId },
      select: { id: true, status: true, tableId: true, endedAt: true },
    });

    if (!snapshot) {
      return jsonError("Visit not found or access denied", 404);
    }

    // A retry after a lost response must not look like a failure.
    if (snapshot.endedAt || snapshot.status === "closed") {
      const closedVisit = await prisma.visit.findFirst({
        where: { id: visitId, restaurantId },
        include: { table: true },
      });
      return jsonSuccess<CloseVisitResponse>(
        { visit: closedVisit },
        { message: "Visit is already closed" }
      );
    }

    if (snapshot.status !== "paid") {
      return jsonError("Only paid visits can be closed", 400);
    }

    const closedVisit = await prisma.$transaction(async (tx) => {
      // Consistent lock order: Table -> Visit.
      if (snapshot.tableId) {
        const table = await lockTable(tx, snapshot.tableId, restaurantId);
        if (!table) throw new Error("TABLE_NOT_FOUND");
      }

      const visit = await lockVisit(tx, visitId, restaurantId);
      if (!visit) throw new Error("VISIT_NOT_FOUND");
      if (visit.status !== "paid") throw new Error("VISIT_NOT_CLOSABLE");

      await tx.visit.update({
        where: { id: visitId },
        data: { status: "closed", endedAt: new Date() },
      });

      const orders = await tx.order.findMany({
        where: {
          visitId,
          restaurantId,
          status: { not: "cancelled" },
        },
        select: { id: true },
      });

      await tx.order.updateMany({
        where: {
          visitId,
          restaurantId,
          status: { not: "cancelled" },
        },
        data: { status: "completed" },
      });

      for (const order of orders) {
        await consumeStockForOrder(tx, {
          restaurantId,
          orderId: order.id,
          userId: Number(context.user.id),
        });
      }

      if (visit.tableId) {
        await releaseTableIfIdle(tx, visit.tableId, restaurantId);
      }

      return tx.visit.findFirst({
        where: { id: visitId, restaurantId },
        include: { table: true },
      });
    }, TRANSACTION_OPTIONS);

    if (closedVisit) {
      await broadcastToTenant(restaurantId, "visit-closed", {
        visit: toRealtimeVisit(closedVisit),
      });
    }

    return jsonSuccess<CloseVisitResponse>(
      { visit: closedVisit },
      { message: "Visit closed successfully" }
    );
  } catch (error: unknown) {
    const err = error as { message?: string };

    if (err?.message === "VISIT_NOT_FOUND" || err?.message === "TABLE_NOT_FOUND") {
      return jsonError("Visit not found or access denied", 404);
    }
    if (err?.message === "VISIT_NOT_CLOSABLE") {
      return jsonError("Visit status changed concurrently; refresh and retry", 409);
    }
    if (isRetryableTransactionError(error)) {
      return jsonError("Closing the visit timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }

    console.error("Error closing visit:", error);
    return jsonError("Failed to close visit", 500);
  }
}
