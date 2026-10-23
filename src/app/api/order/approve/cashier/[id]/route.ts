import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { fromCents, moneyEquals, toCents } from "@/lib/money";
import { lockVisit } from "@/lib/visit-lock";
import { PaymentType } from "@/types/pos";
import { Prisma } from "@prisma/client";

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

interface ApproveCashierRequestBody {
  paymentType?: PaymentType;
  verificationId?: number | string | null;
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const visitId = toPositiveInt(paramId);
  if (!visitId) return jsonError("Invalid visit ID", 400);

  let body: ApproveCashierRequestBody;
  try {
    body = (await req.json()) as ApproveCashierRequestBody;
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
  if (paymentType !== "cash" && !verificationId) {
    return jsonError("A verified payment receipt is required for non-cash payments", 400);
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
    const updatedVisit = await prisma.$transaction(async (tx) => {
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
        await tx.order.updateMany({
          where: {
            visitId,
            restaurantId: context.restaurantId,
            status: { not: "cancelled" },
          },
          data: { status: "completed" },
        });

        if (lockedVisit.tableId) {
          await tx.table.update({
            where: { id: lockedVisit.tableId },
            data: { status: "available" },
          });
        }
      }

      return tx.visit.findFirst({
        where: { id: visitId, restaurantId: context.restaurantId },
        include: VISIT_INCLUDE,
      });
    });

    return jsonSuccess({
      visit: updatedVisit,
      visitClosed: updatedVisit?.status === "closed",
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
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
    if (err?.message === "VERIFICATION_ALREADY_USED") {
      return jsonError("This payment receipt has already been used", 409);
    }
    if (err?.message === "VISIT_ALREADY_PAID") {
      return jsonError("Visit has already been paid", 409);
    }
    console.error("Failed to mark visit as paid:", error);
    return jsonError("Failed to mark visit as paid", 500);
  }
}
