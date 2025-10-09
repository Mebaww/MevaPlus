/*
  Warnings:

  - The values [pending,confirmed,on_dine] on the enum `OrderStatus` will be removed. If these variants are still used in the database, this will fail.
  - The values [payment_due] on the enum `VisitStatus` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `paid` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `upfrontPaymentRequired` on the `RestaurantSettings` table. All the data in the column will be lost.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "public"."OrderStatus_new" AS ENUM ('ordered', 'preparing', 'ready', 'served', 'completed', 'cancelled');
ALTER TABLE "public"."Order" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Order" ALTER COLUMN "status" TYPE "public"."OrderStatus_new" USING ("status"::text::"public"."OrderStatus_new");
ALTER TYPE "public"."OrderStatus" RENAME TO "OrderStatus_old";
ALTER TYPE "public"."OrderStatus_new" RENAME TO "OrderStatus";
DROP TYPE "public"."OrderStatus_old";
ALTER TABLE "public"."Order" ALTER COLUMN "status" SET DEFAULT 'ordered';
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "public"."VisitStatus_new" AS ENUM ('active', 'unpaid', 'paid', 'closed');
ALTER TABLE "public"."Visit" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Visit" ALTER COLUMN "status" TYPE "public"."VisitStatus_new" USING ("status"::text::"public"."VisitStatus_new");
ALTER TYPE "public"."VisitStatus" RENAME TO "VisitStatus_old";
ALTER TYPE "public"."VisitStatus_new" RENAME TO "VisitStatus";
DROP TYPE "public"."VisitStatus_old";
ALTER TABLE "public"."Visit" ALTER COLUMN "status" SET DEFAULT 'active';
COMMIT;

-- AlterTable
ALTER TABLE "public"."Order" DROP COLUMN "paid",
ALTER COLUMN "status" SET DEFAULT 'ordered';

-- AlterTable
ALTER TABLE "public"."RestaurantSettings" DROP COLUMN "upfrontPaymentRequired";
