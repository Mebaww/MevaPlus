/*
  Warnings:

  - A unique constraint covering the columns `[purchaseOrderId,ingredientId,assetId,itemType]` on the table `PurchaseItem` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "PurchaseItemType" AS ENUM ('INGREDIENT', 'ASSET', 'SUPPLY');

-- DropForeignKey
ALTER TABLE "public"."PurchaseItem" DROP CONSTRAINT "PurchaseItem_purchaseOrderId_fkey";

-- DropIndex
DROP INDEX "public"."PurchaseItem_purchaseOrderId_assetId_key";

-- DropIndex
DROP INDEX "public"."PurchaseItem_purchaseOrderId_ingredientId_key";

-- AlterTable
ALTER TABLE "AssetMovement" ADD COLUMN     "assetPurchaseId" INTEGER;

-- AlterTable
ALTER TABLE "PurchaseItem" ADD COLUMN     "isMigrated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "itemType" "PurchaseItemType" NOT NULL DEFAULT 'INGREDIENT';

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "ingredientPurchaseId" INTEGER;

-- CreateTable
CREATE TABLE "IngredientPurchase" (
    "id" SERIAL NOT NULL,
    "purchaseOrderId" INTEGER NOT NULL,
    "ingredientId" INTEGER NOT NULL,
    "orderQuantity" DOUBLE PRECISION NOT NULL,
    "receivedQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitId" INTEGER NOT NULL,
    "unitCost" DOUBLE PRECISION NOT NULL,
    "totalCost" DOUBLE PRECISION NOT NULL,
    "batchNumber" TEXT,
    "expiryDate" TIMESTAMP(3),
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IngredientPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetPurchase" (
    "id" SERIAL NOT NULL,
    "purchaseOrderId" INTEGER NOT NULL,
    "assetId" INTEGER NOT NULL,
    "orderQuantity" INTEGER NOT NULL,
    "unitCost" DOUBLE PRECISION NOT NULL,
    "totalCost" DOUBLE PRECISION NOT NULL,
    "serialNumber" TEXT,
    "warrantyUntil" TIMESTAMP(3),
    "location" TEXT,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IngredientPurchase_purchaseOrderId_idx" ON "IngredientPurchase"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "IngredientPurchase_ingredientId_idx" ON "IngredientPurchase"("ingredientId");

-- CreateIndex
CREATE INDEX "IngredientPurchase_expiryDate_idx" ON "IngredientPurchase"("expiryDate");

-- CreateIndex
CREATE INDEX "IngredientPurchase_createdAt_idx" ON "IngredientPurchase"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "IngredientPurchase_purchaseOrderId_ingredientId_key" ON "IngredientPurchase"("purchaseOrderId", "ingredientId");

-- CreateIndex
CREATE INDEX "AssetPurchase_purchaseOrderId_idx" ON "AssetPurchase"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "AssetPurchase_assetId_idx" ON "AssetPurchase"("assetId");

-- CreateIndex
CREATE INDEX "AssetPurchase_createdAt_idx" ON "AssetPurchase"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AssetPurchase_purchaseOrderId_assetId_key" ON "AssetPurchase"("purchaseOrderId", "assetId");

-- CreateIndex
CREATE INDEX "PurchaseItem_itemType_idx" ON "PurchaseItem"("itemType");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseItem_purchaseOrderId_ingredientId_assetId_itemType_key" ON "PurchaseItem"("purchaseOrderId", "ingredientId", "assetId", "itemType");

-- AddForeignKey
ALTER TABLE "AssetMovement" ADD CONSTRAINT "AssetMovement_assetPurchaseId_fkey" FOREIGN KEY ("assetPurchaseId") REFERENCES "AssetPurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_ingredientPurchaseId_fkey" FOREIGN KEY ("ingredientPurchaseId") REFERENCES "IngredientPurchase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngredientPurchase" ADD CONSTRAINT "IngredientPurchase_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngredientPurchase" ADD CONSTRAINT "IngredientPurchase_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngredientPurchase" ADD CONSTRAINT "IngredientPurchase_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetPurchase" ADD CONSTRAINT "AssetPurchase_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetPurchase" ADD CONSTRAINT "AssetPurchase_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "Asset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
