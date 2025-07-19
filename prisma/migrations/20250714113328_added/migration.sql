/*
  Warnings:

  - A unique constraint covering the columns `[name,businessId]` on the table `Category` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `businessId` to the `Category` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Category_name_key";

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "businessId" INTEGER NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_businessId_key" ON "Category"("name", "businessId");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
