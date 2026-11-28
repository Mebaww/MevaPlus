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
import type { Prisma } from "@prisma/client";
import type {
  CompleteVisitRequest,
  CompleteVisitResponse,
} from "@/types/api-contracts";

const COMPLETED_VISIT_INCLUDE = {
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
} satisfies Prisma.VisitInclude;

export async function POST(req: NextRequest) {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  try {
    let body: Partial<CompleteVisitRequest>;
    try {
      body = (await req.json()) as Partial<CompleteVisitRequest>;
    } catch {
      return jsonError("Invalid JSON body", 400);
    }

    let visitId = toPositiveInt(body.visitId) ?? undefined;
    const orderId = toPositiveInt(body.orderId) ?? undefined;

    // Support offline sync when only orderId is provided
    if (!visitId && orderId) {
      const order = await prisma.order.findFirst({
        where: { id: orderId, restaurantId },
        select: { visitId: true },
      });
      if (order?.visitId) {
        visitId = order.visitId;
      }
    }

    if (!visitId) {
      return jsonError("Missing visitId", 400);
    }

    // Read-ahead for the table id so the table lock can be acquired first.
    const snapshot = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId },
      select: { id: true, status: true, tableId: true },
    });

    if (!snapshot) {
      return jsonError("Visit not found", 404);
    }
    if (snapshot.status === "closed") {
      // A retry after a lost response must not look like a failure. The visit
      // is already in the requested terminal state.
      const closedVisit = await prisma.visit.findFirst({
        where: { id: visitId, restaurantId },
        include: COMPLETED_VISIT_INCLUDE,
      });
      return jsonSuccess<CompleteVisitResponse>(
        { visit: closedVisit },
        { message: "Visit is already closed" }
      );
    }
    if (snapshot.status !== "paid") {
      return jsonError("Visit must be marked as paid before closing", 400);
    }

    // Complete in a single atomic transaction. Locking the table first and the
    // visit second (consistent order) prevents two concurrent requests from
    // closing the same visit or releasing a table that just got a new visit.
    await prisma.$transaction(async (tx) => {
      if (snapshot.tableId) {
        const table = await lockTable(tx, snapshot.tableId, restaurantId);
        if (!table) throw new Error("TABLE_NOT_FOUND");
      }

      const visit = await lockVisit(tx, visitId!, restaurantId);
      if (!visit) throw new Error("VISIT_NOT_FOUND");
      if (visit.status === "closed") throw new Error("VISIT_ALREADY_CLOSED");
      if (visit.status !== "paid") throw new Error("VISIT_NOT_PAYABLE");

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

      // Covers orders that never passed through the kitchen board (for
      // example a cashier completing a counter order). Already-consumed orders
      // are skipped by the helper.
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
    }, TRANSACTION_OPTIONS);

    // Read the response after commit so the transaction only holds its locks
    // for validation and writes.
    const updatedVisit = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId },
      include: COMPLETED_VISIT_INCLUDE,
    });

    if (updatedVisit) {
      await broadcastToTenant(restaurantId, "visit-closed", {
        visit: toRealtimeVisit(updatedVisit),
      });
    }

    return jsonSuccess<CompleteVisitResponse>({ visit: updatedVisit });
  } catch (error: unknown) {
    if (isRetryableTransactionError(error)) {
      return jsonError("Completing the visit timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }
    console.error("Visit complete error:", error);

    const err = error as { code?: string; message?: string };
    if (err.code === "P2025" || err.message === "VISIT_NOT_FOUND") {
      return jsonError("Visit not found", 404);
    }
    if (err.message === "VISIT_NOT_PAYABLE") {
      return jsonError("Visit must be marked as paid before closing", 409);
    }
    if (err.message === "VISIT_ALREADY_CLOSED") {
      return jsonError("Visit is already closed", 400);
    }

    return jsonError("Failed to complete visit", 500);
  }
}
