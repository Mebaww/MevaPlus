export type PaymentProvider = "cbe" | "telebirr" | "abyssinia" | "dashen";

export type VerifyPaymentParams = {
  provider: PaymentProvider;
  reference: string;
  suffix?: string | null;
};

export type NormalizedPaymentDetails = {
  provider: PaymentProvider;
  reference: string;
  transactionId: string;
  status: string;
  amount: number;
  payerName: string | null;
  date: string;
};

export type VerifyPaymentRequestBody = {
  provider: PaymentProvider;
  reference: string;
  suffix?: string | null;
  expectedAmount?: number | string | null;
};

export type PaymentVerificationRecord = {
  id: number;
  restaurantId: number;
  provider: string;
  reference: string;
  amount: number | string;
  payerName: string | null;
  status: string;
  verifiedAt: string | Date;
  usedAt?: string | Date | null;
  visitId?: number | null;
};

export type PaymentVerificationResult = PaymentVerificationRecord;

export type PaymentVerifySuccessResponse = {
  verification: PaymentVerificationRecord;
};

