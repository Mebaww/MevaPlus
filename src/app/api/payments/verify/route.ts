import prisma from "@/lib/prisma";
import { verifyExternalPayment } from "@/lib/payments";
import {
  getClientIp,
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
} from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { fromCents, hasAtMostTwoDecimals, moneyEquals, toCents } from "@/lib/money";
import type {
  PaymentProvider,
  PaymentVerifySuccessResponse,
  VerifyPaymentRequestBody,
} from "@/types/payment";
import { Prisma } from "@prisma/client";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];
const PROVIDERS = new Set<string>(["cbe", "telebirr", "abyssinia", "dashen"]);

export async function POST(req: Request) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const limit = rateLimit(
    `payment:verify:${context.user.id}:${getClientIp(req)}`,
    { windowMs: 10 * 60 * 1000, max: 30 }
  );
  if (!limit.allowed) {
    return jsonError(
      "Too many verification attempts. Please try again later.",
      429,
      {
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: VerifyPaymentRequestBody;
  try {
    body = (await req.json()) as VerifyPaymentRequestBody;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const rawProvider = toBoundedString(body?.provider, { min: 2, max: 20 })?.toLowerCase();
  const reference = toBoundedString(body?.reference, { min: 3, max: 100 });
  const suffix =
    body?.suffix === undefined || body.suffix === null
      ? null
      : toBoundedString(String(body.suffix), { min: 1, max: 20 });

  if (!rawProvider || !PROVIDERS.has(rawProvider)) {
    return jsonError("Unsupported payment provider", 400);
  }
  const provider = rawProvider as PaymentProvider;

  if (!reference) {
    return jsonError("A transaction reference is required", 400);
  }
  if ((provider === "cbe" || provider === "abyssinia") && !suffix) {
    return jsonError("An account suffix is required for this provider", 400);
  }

  let verified;
  try {
    verified = await verifyExternalPayment({ provider, reference, suffix });
  } catch (error: unknown) {
    return jsonError(
      error instanceof Error ? error.message : "Payment verification failed",
      400
    );
  }

  const hasExpectedAmount =
    body?.expectedAmount !== undefined && body?.expectedAmount !== null;
  const expectedAmountCents = hasExpectedAmount
    ? toCents(body.expectedAmount)
    : null;

  if (
    hasExpectedAmount &&
    (expectedAmountCents === null ||
      expectedAmountCents < 0 ||
      !hasAtMostTwoDecimals(body.expectedAmount))
  ) {
    return jsonError("Invalid expected amount", 400);
  }

  const verifiedCents = toCents(verified.amount);
  if (verifiedCents === null || verifiedCents <= 0) {
    return jsonError("Payment verification returned an invalid amount", 400);
  }

  if (expectedAmountCents !== null && verifiedCents !== expectedAmountCents) {
    return jsonError(
      "The verified amount does not match the expected amount",
      409
    );
  }

  try {
    const existing = await prisma.paymentVerification.findFirst({
      where: {
        provider,
        reference: verified.reference,
      },
    });

    if (existing) {
      if (existing.restaurantId !== context.restaurantId) {
        return jsonError(
          "This transaction receipt belongs to another restaurant",
          409
        );
      }
      if (existing.usedAt) {
        return jsonError("This transaction receipt has already been used", 409);
      }
      if (!moneyEquals(existing.amount, fromCents(verifiedCents))) {
        return jsonError(
          "This transaction receipt does not match the payment",
          409
        );
      }
      return jsonSuccess<PaymentVerifySuccessResponse>({ verification: existing });
    }

    const verification = await prisma.paymentVerification.create({
      data: {
        restaurantId: context.restaurantId,
        provider,
        reference: verified.reference,
        amount: fromCents(verifiedCents),
        payerName: verified.payerName || null,
        status: "verified",
      },
    });

    return jsonSuccess<PaymentVerifySuccessResponse>(
      { verification },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return jsonError(
        "This transaction receipt is already being processed",
        409
      );
    }
    console.error("Payment verification error:", error);
    return jsonError("Failed to save payment verification", 500);
  }
}
