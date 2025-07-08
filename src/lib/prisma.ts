// src/lib/prisma.ts (Modified)
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as any as { prisma?: PrismaClient };

let prisma: PrismaClient; // Declare it as a local variable first

if (process.env.NODE_ENV === "production") {
  prisma = new PrismaClient();
} else {
  // Use a global variable in development to avoid creating new instances
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient();
  }
  prisma = globalForPrisma.prisma;
}

export default prisma; // Now it's a default export