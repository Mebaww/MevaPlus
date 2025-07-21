-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_visitId_fkey";

-- AlterTable
ALTER TABLE "Order" ALTER COLUMN "visitId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
