-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PurchaseOrder" ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;
