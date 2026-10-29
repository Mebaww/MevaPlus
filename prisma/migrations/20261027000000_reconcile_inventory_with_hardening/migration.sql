-- Align the merged migration history with the hardened schema:
--  * purchases may exist without a supplier ("direct purchase")
--  * single-column indexes superseded by the 2026 composite indexes are removed

-- DropForeignKey
ALTER TABLE "PurchaseOrder" DROP CONSTRAINT IF EXISTS "PurchaseOrder_supplierId_fkey";

-- AlterTable
ALTER TABLE "PurchaseOrder" ALTER COLUMN "supplierId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- DropIndex
DROP INDEX IF EXISTS "Order_createdAt_idx";

-- DropIndex
DROP INDEX IF EXISTS "Order_restaurantId_status_idx";

-- DropIndex
DROP INDEX IF EXISTS "Shift_startTime_idx";

-- DropIndex
DROP INDEX IF EXISTS "Transaction_createdAt_idx";

-- DropIndex
DROP INDEX IF EXISTS "Visit_restaurantId_status_idx";

-- DropIndex
DROP INDEX IF EXISTS "Visit_status_idx";

-- DropIndex
DROP INDEX IF EXISTS "Visit_tableId_restaurantId_endedAt_idx";
