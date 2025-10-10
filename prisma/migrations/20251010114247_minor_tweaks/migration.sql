/*
  Warnings:

  - A unique constraint covering the columns `[name,restaurantId,isDeleted]` on the table `Unit` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[symbol,restaurantId,isDeleted]` on the table `Unit` will be added. If there are existing duplicate values, this will fail.
  - Changed the type of `alertType` on the `StockAlert` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('LOW_STOCK', 'OUT_OF_STOCK', 'MAINTENANCE_DUE', 'EXPIRED');

-- DropIndex
DROP INDEX "public"."Unit_name_restaurantId_key";

-- DropIndex
DROP INDEX "public"."Unit_symbol_restaurantId_key";

-- AlterTable
ALTER TABLE "StockAlert" DROP COLUMN "alertType",
ADD COLUMN     "alertType" "AlertType" NOT NULL;

-- AlterTable
ALTER TABLE "Unit" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "isDeleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "Unit_name_restaurantId_isDeleted_key" ON "Unit"("name", "restaurantId", "isDeleted");

-- CreateIndex
CREATE UNIQUE INDEX "Unit_symbol_restaurantId_isDeleted_key" ON "Unit"("symbol", "restaurantId", "isDeleted");
