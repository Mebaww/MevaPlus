/*
  Warnings:

  - A unique constraint covering the columns `[name,groupId]` on the table `AddOn` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[name,businessId]` on the table `AddOnGroup` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `businessId` to the `AddOn` table without a default value. This is not possible if the table is not empty.
  - Added the required column `businessId` to the `AddOnGroup` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "AddOn" ADD COLUMN     "businessId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "AddOnGroup" ADD COLUMN     "businessId" INTEGER NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "AddOn_name_groupId_key" ON "AddOn"("name", "groupId");

-- CreateIndex
CREATE UNIQUE INDEX "AddOnGroup_name_businessId_key" ON "AddOnGroup"("name", "businessId");

-- AddForeignKey
ALTER TABLE "AddOnGroup" ADD CONSTRAINT "AddOnGroup_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AddOn" ADD CONSTRAINT "AddOn_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
