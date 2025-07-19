/*
  Warnings:

  - You are about to drop the column `groupId` on the `AddOn` table. All the data in the column will be lost.
  - You are about to drop the `AddOnGroup` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[name,dishId]` on the table `AddOn` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "AddOn" DROP CONSTRAINT "AddOn_groupId_fkey";

-- DropForeignKey
ALTER TABLE "AddOnGroup" DROP CONSTRAINT "AddOnGroup_businessId_fkey";

-- DropForeignKey
ALTER TABLE "_DishModifierGroups" DROP CONSTRAINT "_DishModifierGroups_B_fkey";

-- DropIndex
DROP INDEX "AddOn_name_groupId_key";

-- AlterTable
ALTER TABLE "AddOn" DROP COLUMN "groupId";

-- DropTable
DROP TABLE "AddOnGroup";

-- CreateTable
CREATE TABLE "OrderItemModifierOption" (
    "id" SERIAL NOT NULL,
    "orderItemId" INTEGER NOT NULL,
    "modifierOptionId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderItemModifierOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModifierGroup" (
    "id" SERIAL NOT NULL,
    "businessId" INTEGER NOT NULL,
    "dishId" INTEGER,
    "name" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "minSelect" INTEGER NOT NULL DEFAULT 0,
    "maxSelect" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ModifierGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModifierOption" (
    "id" SERIAL NOT NULL,
    "modifierGroupId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "ModifierOption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModifierGroup_name_businessId_key" ON "ModifierGroup"("name", "businessId");

-- CreateIndex
CREATE UNIQUE INDEX "ModifierOption_name_modifierGroupId_key" ON "ModifierOption"("name", "modifierGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "AddOn_name_dishId_key" ON "AddOn"("name", "dishId");

-- AddForeignKey
ALTER TABLE "OrderItemModifierOption" ADD CONSTRAINT "OrderItemModifierOption_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItemModifierOption" ADD CONSTRAINT "OrderItemModifierOption_modifierOptionId_fkey" FOREIGN KEY ("modifierOptionId") REFERENCES "ModifierOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierGroup" ADD CONSTRAINT "ModifierGroup_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierGroup" ADD CONSTRAINT "ModifierGroup_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierOption" ADD CONSTRAINT "ModifierOption_modifierGroupId_fkey" FOREIGN KEY ("modifierGroupId") REFERENCES "ModifierGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DishModifierGroups" ADD CONSTRAINT "_DishModifierGroups_B_fkey" FOREIGN KEY ("B") REFERENCES "ModifierGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
