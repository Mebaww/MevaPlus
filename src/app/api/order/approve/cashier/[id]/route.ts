import { NextRequest } from "next/server";
import prisma, {
  TRANSACTION_OPTIONS,
  isRetryableTransactionError,
} from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { fromCents, moneyEquals, toCents } from "@/lib/money";
import { lockVisit } from "@/lib/visit-lock";
import { lockTable, releaseTableIfIdle } from "@/lib/visit-service";
import { consumeStockForOrder } from "@/lib/stock-consumption";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeVisit } from "@/lib/realtime-payloads";
import { Prisma } from "@prisma/client";
import type { ApproveVisitPaymentResponse, ApproveVisitPaymentRequest } from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];
const VALID_PAYMENT_TYPES = new Set<string>(["cash", "card", "mobile_money", "other"]);

const VISIT_INCLUDE = {
  table: { select: { id: true, name: true, status: true } },
  orders: {
    where: { status: { not: "cancelled" } },
    include: {
      user: { select: { id: true, name: true, role: true } },
      items: {
        where: { isVoided: false },
        include: {
          dish: {
            include: {
              addOns: { include: { addOn: true } },
            },
          },
          addOns: true,
          modifierSelections: { include: { modifierOption: true } },
        },
      },
    },
  },
  transactions: true,
  paymentVerifications: true,
} satisfies Prisma.VisitInclude;

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const visitId = toPositiveInt(paramId);
  if (!visitId) return jsonError("Invalid visit ID", 400);

  let body: Partial<ApproveVisitPaymentRequest>;
  try {
    body = (await req.json()) as Partial<ApproveVisitPaymentRequest>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const paymentType = body?.paymentType;
  if (!paymentType || !VALID_PAYMENT_TYPES.has(paymentType)) {
    return jsonError("Invalid payment type", 400);
  }

  const verificationId =
    body?.verificationId === undefined || body?.verificationId === null
      ? null
      : toPositiveInt(body.verificationId);
  if (body?.verificationId !== undefined && body?.verificationId !== null && !verificationId) {
    return jsonError("Invalid payment verification", 400);
  }
  if (paymentType === "mobile_money" && !verificationId) {
    return jsonError("A verified payment receipt is required for mobile money payments", 400);
  }

  if (context.user.role === "waiter") {
    const settings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId: context.restaurantId },
      select: { waiterCanMarkVisitAsPaid: true },
    });
    if (!settings?.waiterCanMarkVisitAsPaid) {
      return jsonError(
        "Waiters are not allowed to mark visits as paid. Ask a cashier or manager.",
        403
      );
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Read-ahead is unnecessary here: the visit row is locked below, but the
      // table lock must be acquired first to keep a consistent lock order
      // (Table -> Visit) with the order create/close paths.
      const snapshot = await tx.visit.findFirst({
        where: { id: visitId, restaurantId: context.restaurantId },
        select: { tableId: true },
      });
      if (!snapshot) throw new Error("VISIT_NOT_FOUND");

      if (snapshot.tableId) {
        const table = await lockTable(tx, snapshot.tableId, context.restaurantId);
        if (!table) throw new Error("VISIT_NOT_FOUND");
      }

      const lockedVisit = await lockVisit(tx, visitId, context.restaurantId);
      if (!lockedVisit) throw new Error("VISIT_NOT_FOUND");
      if (["paid", "closed"].includes(lockedVisit.status)) {
        throw new Error("VISIT_ALREADY_PAID");
      }

      const payableItems = await tx.orderItem.findMany({
        where: {
          isVoided: false,
          order: {
            visitId,
            restaurantId: context.restaurantId,
            status: { not: "cancelled" },
          },
        },
        select: { totalPrice: true },
      });

      let totalAmountCents = 0;
      for (const item of payableItems) {
        const itemCents = toCents(item.totalPrice);
        if (itemCents === null || itemCents < 0) {
          throw new Error("VISIT_INVALID_AMOUNT");
        }
        totalAmountCents += itemCents;
        if (!Number.isSafeInteger(totalAmountCents)) {
          throw new Error("VISIT_INVALID_AMOUNT");
        }
      }

      if (totalAmountCents <= 0) {
        throw new Error("VISIT_NOT_PAYABLE");
      }
      const totalAmount = fromCents(totalAmountCents);

      if (verificationId) {
        const verification = await tx.paymentVerification.findFirst({
          where: {
            id: verificationId,
            restaurantId: context.restaurantId,
            status: "verified",
            usedAt: null,
          },
        });

        if (!verification) {
          throw new Error("VERIFICATION_NOT_FOUND");
        }
        if (!moneyEquals(verification.amount, totalAmount)) {
          throw new Error("VERIFICATION_AMOUNT_MISMATCH");
        }

        const claimed = await tx.paymentVerification.updateMany({
          where: { id: verification.id, usedAt: null },
          data: { usedAt: new Date(), visitId },
        });
        if (claimed.count !== 1) {
          throw new Error("VERIFICATION_ALREADY_USED");
        }
      }

      const isDelivery = lockedVisit.type === "delivery";
      const statusUpdate = await tx.visit.updateMany({
        where: {
          id: visitId,
          restaurantId: context.restaurantId,
          status: { notIn: ["paid", "closed"] },
        },
        data: {
          status: isDelivery ? "closed" : "paid",
          paidAt: new Date(),
          ...(isDelivery ? { endedAt: new Date() } : {}),
        },
      });

      if (statusUpdate.count !== 1) {
        throw new Error("VISIT_ALREADY_PAID");
      }

      await tx.transaction.create({
        data: {
          visitId,
          restaurantId: context.restaurantId,
          amount: totalAmount,
          paymentType,
        },
      });

      if (isDelivery) {
        const orders = await tx.order.findMany({
          where: {
            visitId,
            restaurantId: context.restaurantId,
            status: { not: "cancelled" },
          },
          select: { id: true },
        });

        await tx.order.updateMany({
          where: {
            visitId,
            restaurantId: context.restaurantId,
            status: { not: "cancelled" },
          },
          data: { status: "completed" },
        });

        // Delivery visits close at payment, so this is their last chance to
        // consume ingredients. Orders already consumed by the kitchen are
        // skipped by the helper.
        for (const order of orders) {
          await consumeStockForOrder(tx, {
            restaurantId: context.restaurantId,
            orderId: order.id,
            userId: Number(context.user.id),
          });
        }

        if (lockedVisit.tableId) {
          await releaseTableIfIdle(tx, lockedVisit.tableId, context.restaurantId);
        }
      }
    }, TRANSACTION_OPTIONS);

    // Load the response payload *after* the transaction commits. This include
    // fans out across orders, items, dishes, add-ons and modifiers; running it
    // inside the transaction was what pushed payments past the interactive
    // transaction limit on hosted Postgres. The committed rows are stable, so
    // reading them afterwards is equivalent and far cheaper on locks.
    const updatedVisit = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId: context.restaurantId },
      include: VISIT_INCLUDE,
    });

    if (updatedVisit) {
      await broadcastToTenant(context.restaurantId, "visit-paid", {
        visit: toRealtimeVisit(updatedVisit),
      });
      if (updatedVisit.status === "closed") {
        await broadcastToTenant(context.restaurantId, "visit-closed", {
          visit: toRealtimeVisit(updatedVisit),
        });
      }
    }

    return jsonSuccess<ApproveVisitPaymentResponse>({
      visit: updatedVisit,
      visitClosed: updatedVisit?.status === "closed",
    });
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };
    if (err?.message === "VISIT_NOT_FOUND") {
      return jsonError("Visit not found", 404);
    }
    if (err?.message === "VISIT_NOT_PAYABLE") {
      return jsonError("Visit has no payable items", 400);
    }
    if (err?.message === "VISIT_INVALID_AMOUNT") {
      return jsonError("Visit contains an invalid amount", 409);
    }
    if (err?.message === "VERIFICATION_NOT_FOUND") {
      return jsonError("Verified payment receipt not found or already used", 400);
    }
    if (err?.message === "VERIFICATION_AMOUNT_MISMATCH") {
      return jsonError("The verified amount does not match the visit total", 409);
    }
    if (err?.message?.includes("VERIFICATION_ALREADY_USED")) {
      return jsonError("This payment receipt has already been used", 409);
    }
    if (err?.message?.includes("VISIT_ALREADY_PAID")) {
      return jsonError("Visit has already been paid", 409);
    }
    // P2028: transaction expired before commit; P2034: write conflict /
    // deadlock. Neither leaves partial payment data behind, so the client can
    // safely retry. Return a retryable status instead of an opaque 500.
    if (isRetryableTransactionError(error)) {
      return jsonError(
        "Payment processing took too long and was rolled back. Please retry.",
        503,
        { headers: { "Retry-After": "2" } }
      );
    }
    console.error("Failed to mark visit as paid:", error);
    return jsonError("Failed to mark visit as paid", 500);
  }
}
