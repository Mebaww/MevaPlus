const PROVIDERS = new Set(["cbe", "telebirr", "abyssinia", "dashen"]);
const DEFAULT_BASE_URL = "https://verifyapi.leulzenebe.pro";

function parseAmount(value) {
  if (value === null || value === undefined) return null;
  const cleaned = String(value).replace(/,/g, "").replace(/[^0-9.]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : null;
}

function normalize(provider, raw) {
  switch (provider) {
    case "telebirr": {
      if (!raw?.success || !raw.data) return null;
      return {
        transactionId: raw.data.receiptNo,
        status: raw.data.transactionStatus,
        amount: parseAmount(raw.data.totalPaidAmount),
        payerName: raw.data.payerName || null,
        date: raw.data.paymentDate || new Date().toISOString(),
      };
    }
    case "cbe": {
      if (!raw?.success) return null;
      return {
        transactionId: raw.reference,
        status: "Completed",
        amount: parseAmount(raw.amount),
        payerName: raw.payer || null,
        date: raw.date || new Date().toISOString(),
      };
    }
    case "dashen": {
      if (!raw?.success) return null;
      return {
        transactionId: raw.transactionReference,
        status: "Completed",
        amount: parseAmount(raw.total),
        payerName: raw.senderName || null,
        date: raw.date || new Date().toISOString(),
      };
    }
    case "abyssinia": {
      if (!raw?.success || !raw.data) return null;
      return {
        transactionId: raw.data.reference,
        status: "Completed",
        amount: parseAmount(raw.data.amount),
        payerName: raw.data.payer || null,
        date: raw.data.date || new Date().toISOString(),
      };
    }
    default:
      return null;
  }
}

export async function verifyExternalPayment({ provider, reference, suffix }) {
  if (!PROVIDERS.has(provider)) {
    throw new Error("Unsupported payment provider");
  }

  const apiKey =
    process.env.PAYMENT_VERIFICATION_API_KEY ||
    process.env.VERIFICATION_API_KEY;

  if (!apiKey) {
    throw new Error("Payment verification is not configured");
  }

  const baseUrl = (process.env.PAYMENT_VERIFICATION_API_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
  const body =
    provider === "cbe"
      ? { reference, accountSuffix: suffix }
      : provider === "abyssinia"
        ? { reference, suffix }
        : { reference };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  let response;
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
  } catch (error) {
    if (error.name === "AbortError") throw new Error("Payment verification timed out");
    throw new Error("Payment verification service is unavailable");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error("Payment verification failed");
  }

  const raw = await response.json();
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
