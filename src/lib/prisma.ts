
import { PrismaClient } from "@prisma/client";

/**
 * Default options for interactive transactions.
 *
 * Prisma defaults to a 2s wait for a connection and a 5s transaction lifetime.
 * That is too tight for a hosted Postgres (Neon/Render): a single cold start or
 * network hiccup can exceed it and abort a payment midway.
 *
 * 20s is a safety ceiling, not a target. Transactions are kept short (writes
 * only) and response payloads are read *after* commit, so a healthy request
 * finishes in well under a second.
 */
export const TRANSACTION_OPTIONS = {
  maxWait: 10_000,
  timeout: 20_000,
} as const;

/**
 * True when an error means the transaction was rolled back and the caller can
 * safely retry the whole operation.
 *
 * - P2028: interactive transaction expired/closed before commit.
 * - P2034: write conflict or deadlock detected by Postgres.
 */
export function isRetryableTransactionError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return code === "P2028" || code === "P2034";
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;