import type {
  NormalizedPaymentDetails,
  PaymentProvider,
  VerifyPaymentParams,
} from "@/types/payment";

const PROVIDERS = new Set<string>(["cbe", "telebirr", "abyssinia", "dashen"]);
const DEFAULT_BASE_URL = "https://verifyapi.leulzenebe.pro";

function parseAmount(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).replace(/,/g, "").replace(/[^0-9.]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : null;
}

type ProviderRawResponse = Record<string, unknown> & {
  success?: boolean;
  data?: Record<string, unknown>;
  reference?: string;
  transactionReference?: string;
  amount?: unknown;
  total?: unknown;
  payer?: string;
  senderName?: string;
  date?: string;
};

function normalize(
  provider: PaymentProvider,
  raw: ProviderRawResponse
): Omit<NormalizedPaymentDetails, "provider" | "reference"> | null {
  switch (provider) {
    case "telebirr": {
      const data = raw?.data as Record<string, unknown> | undefined;
      if (!raw?.success || !data) return null;
      return {
        transactionId: String(data.receiptNo || ""),
        status: String(data.transactionStatus || ""),
        amount: parseAmount(data.totalPaidAmount) ?? 0,
        payerName: data.payerName ? String(data.payerName) : null,
        date: data.paymentDate ? String(data.paymentDate) : new Date().toISOString(),
      };
    }
    case "cbe": {
      if (!raw?.success) return null;
      return {
        transactionId: String(raw.reference || ""),
        status: "Completed",
        amount: parseAmount(raw.amount) ?? 0,
        payerName: raw.payer ? String(raw.payer) : null,
        date: raw.date ? String(raw.date) : new Date().toISOString(),
      };
    }
    case "dashen": {
      if (!raw?.success) return null;
      return {
        transactionId: String(raw.transactionReference || ""),
        status: "Completed",
        amount: parseAmount(raw.total) ?? 0,
        payerName: raw.senderName ? String(raw.senderName) : null,
        date: raw.date ? String(raw.date) : new Date().toISOString(),
      };
    }
    case "abyssinia": {
      const data = raw?.data as Record<string, unknown> | undefined;
      if (!raw?.success || !data) return null;
      return {
        transactionId: String(data.reference || ""),
        status: "Completed",
        amount: parseAmount(data.amount) ?? 0,
        payerName: data.payer ? String(data.payer) : null,
        date: data.date ? String(data.date) : new Date().toISOString(),
      };
    }
    default:
      return null;
  }
}

export async function verifyExternalPayment({
  provider,
  reference,
  suffix,
}: VerifyPaymentParams): Promise<NormalizedPaymentDetails> {
  if (!PROVIDERS.has(provider)) {
    throw new Error("Unsupported payment provider");
  }

  const apiKey =
    process.env.PAYMENT_VERIFICATION_API_KEY ||
    process.env.VERIFICATION_API_KEY;

  if (!apiKey) {
    throw new Error("Payment verification is not configured");
  }

  const baseUrl = (
    process.env.PAYMENT_VERIFICATION_API_URL || DEFAULT_BASE_URL
  ).replace(/\/$/, "");

  const body =
    provider === "cbe"
      ? { reference, accountSuffix: suffix }
      : provider === "abyssinia"
        ? { reference, suffix }
        : { reference };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/verify-${provider}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Payment verification timed out");
    }
    throw new Error("Payment verification service is unavailable");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error("Payment verification failed");
  }

  const raw = (await response.json()) as ProviderRawResponse;
  const normalized = normalize(provider, raw);

  if (!normalized || normalized.status !== "Completed") {
    throw new Error("Transaction was not found or is not completed");
  }

  if (!normalized.transactionId) {
    throw new Error("Payment verification did not return a transaction reference");
  }

  if (normalized.amount === null || normalized.amount <= 0) {
    throw new Error("Payment verification did not return a valid amount");
  }

  return {
    ...normalized,
    provider,
    reference: String(normalized.transactionId),
  };
}
