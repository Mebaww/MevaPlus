/*
  Warnings:

  - The `assetType` column on the `Asset` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the `PurchaseItem` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `_AssetMovementToPurchaseItem` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "assetType" AS ENUM ('EQUIPMENT', 'UTENSIL', 'SUPPLY', 'ELECTRONIC', 'FURNITURE');

-- DropForeignKey
ALTER TABLE "public"."PurchaseItem" DROP CONSTRAINT "PurchaseItem_assetId_fkey";

-- DropForeignKey
ALTER TABLE "public"."PurchaseItem" DROP CONSTRAINT "PurchaseItem_ingredientId_fkey";

-- DropForeignKey
ALTER TABLE "public"."PurchaseItem" DROP CONSTRAINT "PurchaseItem_purchaseOrderId_fkey";

-- DropForeignKey
ALTER TABLE "public"."PurchaseItem" DROP CONSTRAINT "PurchaseItem_unitId_fkey";

-- DropForeignKey
ALTER TABLE "public"."StockMovement" DROP CONSTRAINT "StockMovement_purchaseItemId_fkey";

-- DropForeignKey
ALTER TABLE "public"."_AssetMovementToPurchaseItem" DROP CONSTRAINT "_AssetMovementToPurchaseItem_A_fkey";

-- DropForeignKey
ALTER TABLE "public"."_AssetMovementToPurchaseItem" DROP CONSTRAINT "_AssetMovementToPurchaseItem_B_fkey";

-- AlterTable
ALTER TABLE "Asset" DROP COLUMN "assetType",
ADD COLUMN     "assetType" "assetType" NOT NULL DEFAULT 'EQUIPMENT';

-- DropTable
DROP TABLE "public"."PurchaseItem";

-- DropTable
DROP TABLE "public"."_AssetMovementToPurchaseItem";

-- DropEnum
DROP TYPE "public"."InventoryType";

-- DropEnum
DROP TYPE "public"."PurchaseItemType";
