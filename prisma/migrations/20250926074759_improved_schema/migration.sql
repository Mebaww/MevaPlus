/*
  Warnings:

  - You are about to drop the column `isPaid` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `orderId` on the `Table` table. All the data in the column will be lost.
  - You are about to drop the column `orderId` on the `Transaction` table. All the data in the column will be lost.
  - Added the required column `visitId` to the `Transaction` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "public"."VisitStatus" AS ENUM ('active', 'payment_due', 'paid', 'closed');

-- DropForeignKey
ALTER TABLE "public"."Order" DROP CONSTRAINT "Order_visitId_fkey";

-- DropForeignKey
ALTER TABLE "public"."OrderItem" DROP CONSTRAINT "OrderItem_orderId_fkey";

-- DropForeignKey
ALTER TABLE "public"."OrderItemAddOn" DROP CONSTRAINT "OrderItemAddOn_orderItemId_fkey";

-- DropForeignKey
ALTER TABLE "public"."OrderItemModifierOption" DROP CONSTRAINT "OrderItemModifierOption_orderItemId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Transaction" DROP CONSTRAINT "Transaction_orderId_fkey";

-- AlterTable
ALTER TABLE "public"."Order" DROP COLUMN "isPaid";

-- AlterTable
ALTER TABLE "public"."Table" DROP COLUMN "orderId";

-- AlterTable
ALTER TABLE "public"."Transaction" DROP COLUMN "orderId",
ADD COLUMN     "visitId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Visit" ADD COLUMN     "status" "public"."VisitStatus" NOT NULL DEFAULT 'active';

-- AddForeignKey
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "public"."Visit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "public"."Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OrderItemAddOn" ADD CONSTRAINT "OrderItemAddOn_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "public"."OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OrderItemModifierOption" ADD CONSTRAINT "OrderItemModifierOption_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "public"."OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transaction" ADD CONSTRAINT "Transaction_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "public"."Visit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
