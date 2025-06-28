-- AlterTable
ALTER TABLE "Table" ADD COLUMN     "orderId" INTEGER,
ADD COLUMN     "shape" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'Available';
