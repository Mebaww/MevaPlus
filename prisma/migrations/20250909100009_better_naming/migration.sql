/*
  Warnings:

  - You are about to drop the column `tenantId` on the `AddOn` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Category` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Dish` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Invite` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `ModifierGroup` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Shift` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Table` table. All the data in the column will be lost.
  - You are about to drop the column `phone` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `tenantId` on the `Visit` table. All the data in the column will be lost.
  - You are about to drop the `Tenant` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `TenantSettings` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[name,restaurantId]` on the table `Category` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[name,restaurantId,dishId]` on the table `ModifierGroup` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[pinCode,restaurantId]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `restaurantId` to the `AddOn` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Category` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Dish` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Invite` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `ModifierGroup` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Shift` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Table` table without a default value. This is not possible if the table is not empty.
  - Added the required column `personalPhone` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Visit` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."AddOn" DROP CONSTRAINT "AddOn_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Category" DROP CONSTRAINT "Category_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Dish" DROP CONSTRAINT "Dish_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Invite" DROP CONSTRAINT "Invite_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."ModifierGroup" DROP CONSTRAINT "ModifierGroup_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Order" DROP CONSTRAINT "Order_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Shift" DROP CONSTRAINT "Shift_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Table" DROP CONSTRAINT "Table_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Tenant" DROP CONSTRAINT "Tenant_ownerId_fkey";

-- DropForeignKey
ALTER TABLE "public"."TenantSettings" DROP CONSTRAINT "TenantSettings_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."User" DROP CONSTRAINT "User_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Visit" DROP CONSTRAINT "Visit_tenantId_fkey";

-- DropIndex
DROP INDEX "public"."Category_name_tenantId_key";

-- DropIndex
DROP INDEX "public"."ModifierGroup_name_tenantId_dishId_key";

-- DropIndex
DROP INDEX "public"."User_pinCode_tenantId_key";

-- AlterTable
ALTER TABLE "public"."AddOn" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Category" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Dish" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Invite" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."ModifierGroup" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Order" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Shift" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."Table" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "public"."User" DROP COLUMN "phone",
DROP COLUMN "tenantId",
ADD COLUMN     "personalPhone" TEXT NOT NULL,
ADD COLUMN     "restaurantId" INTEGER;

-- AlterTable
ALTER TABLE "public"."Visit" DROP COLUMN "tenantId",
ADD COLUMN     "restaurantId" INTEGER NOT NULL;

-- DropTable
DROP TABLE "public"."Tenant";

-- DropTable
DROP TABLE "public"."TenantSettings";

-- CreateTable
CREATE TABLE "public"."Restaurant" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "primaryPhone" TEXT NOT NULL,
    "secondaryPhone" TEXT,
    "logo" TEXT,
    "address" TEXT,
    "ownerId" INTEGER NOT NULL,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."RestaurantSettings" (
    "id" SERIAL NOT NULL,
    "restaurantId" INTEGER NOT NULL,
    "upfrontPaymentRequired" BOOLEAN NOT NULL DEFAULT true,
    "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currencyCode" TEXT NOT NULL DEFAULT 'ETB',
    "lowStockNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RestaurantSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Restaurant_ownerId_key" ON "public"."Restaurant"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "RestaurantSettings_restaurantId_key" ON "public"."RestaurantSettings"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_restaurantId_key" ON "public"."Category"("name", "restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "ModifierGroup_name_restaurantId_dishId_key" ON "public"."ModifierGroup"("name", "restaurantId", "dishId");

-- CreateIndex
CREATE UNIQUE INDEX "User_pinCode_restaurantId_key" ON "public"."User"("pinCode", "restaurantId");

-- AddForeignKey
ALTER TABLE "public"."Shift" ADD CONSTRAINT "Shift_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."User" ADD CONSTRAINT "User_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Restaurant" ADD CONSTRAINT "Restaurant_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RestaurantSettings" ADD CONSTRAINT "RestaurantSettings_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Invite" ADD CONSTRAINT "Invite_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Table" ADD CONSTRAINT "Table_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Order" ADD CONSTRAINT "Order_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Dish" ADD CONSTRAINT "Dish_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Category" ADD CONSTRAINT "Category_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Visit" ADD CONSTRAINT "Visit_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ModifierGroup" ADD CONSTRAINT "ModifierGroup_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."AddOn" ADD CONSTRAINT "AddOn_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "public"."Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
