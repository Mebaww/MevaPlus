/*
  Warnings:

  - You are about to drop the column `dishId` on the `AddOn` table. All the data in the column will be lost.
  - You are about to drop the column `dishId` on the `ModifierGroup` table. All the data in the column will be lost.
  - You are about to drop the `_DishModifierGroups` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[name,restaurantId,isDeleted]` on the table `AddOn` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[name,restaurantId,isDeleted]` on the table `ModifierGroup` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "public"."AddOn" DROP CONSTRAINT "AddOn_dishId_fkey";

-- DropForeignKey
ALTER TABLE "public"."ModifierGroup" DROP CONSTRAINT "ModifierGroup_dishId_fkey";

-- DropForeignKey
ALTER TABLE "public"."_DishModifierGroups" DROP CONSTRAINT "_DishModifierGroups_A_fkey";

-- DropForeignKey
ALTER TABLE "public"."_DishModifierGroups" DROP CONSTRAINT "_DishModifierGroups_B_fkey";

-- DropIndex
DROP INDEX "public"."AddOn_name_dishId_restaurantId_isDeleted_key";

-- DropIndex
DROP INDEX "public"."ModifierGroup_name_restaurantId_dishId_isDeleted_key";

-- AlterTable
ALTER TABLE "public"."AddOn" DROP COLUMN "dishId";

-- AlterTable
ALTER TABLE "public"."ModifierGroup" DROP COLUMN "dishId";

-- DropTable
DROP TABLE "public"."_DishModifierGroups";

-- CreateTable
CREATE TABLE "public"."DishAddOn" (
    "id" SERIAL NOT NULL,
    "dishId" INTEGER NOT NULL,
    "addOnId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DishAddOn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DishModifierGroup" (
    "id" SERIAL NOT NULL,
    "dishId" INTEGER NOT NULL,
    "modifierGroupId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DishModifierGroup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DishAddOn_dishId_addOnId_key" ON "public"."DishAddOn"("dishId", "addOnId");

-- CreateIndex
CREATE UNIQUE INDEX "DishModifierGroup_dishId_modifierGroupId_key" ON "public"."DishModifierGroup"("dishId", "modifierGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "AddOn_name_restaurantId_isDeleted_key" ON "public"."AddOn"("name", "restaurantId", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "ModifierGroup_name_restaurantId_isDeleted_key" ON "public"."ModifierGroup"("name", "restaurantId", "isDeleted");

-- AddForeignKey
ALTER TABLE "public"."DishAddOn" ADD CONSTRAINT "DishAddOn_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "public"."Dish"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DishAddOn" ADD CONSTRAINT "DishAddOn_addOnId_fkey" FOREIGN KEY ("addOnId") REFERENCES "public"."AddOn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DishModifierGroup" ADD CONSTRAINT "DishModifierGroup_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "public"."Dish"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."DishModifierGroup" ADD CONSTRAINT "DishModifierGroup_modifierGroupId_fkey" FOREIGN KEY ("modifierGroupId") REFERENCES "public"."ModifierGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
