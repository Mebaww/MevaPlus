/*
  Warnings:

  - You are about to drop the column `kitchenNotificationsEnabled` on the `TenantSettings` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."TenantSettings" DROP COLUMN "kitchenNotificationsEnabled",
ADD COLUMN     "currencyCode" TEXT NOT NULL DEFAULT 'ETB',
ADD COLUMN     "lowStockNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
ALTER COLUMN "upfrontPaymentRequired" SET DEFAULT true;

-- AlterTable
ALTER TABLE "public"."UserSettings" ALTER COLUMN "theme" SET DEFAULT 'system';
