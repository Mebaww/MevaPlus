/*
  Warnings:

  - A unique constraint covering the columns `[name,businessId,dishId]` on the table `ModifierGroup` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "ModifierGroup_name_businessId_key";

-- CreateIndex
CREATE UNIQUE INDEX "ModifierGroup_name_businessId_dishId_key" ON "ModifierGroup"("name", "businessId", "dishId");
