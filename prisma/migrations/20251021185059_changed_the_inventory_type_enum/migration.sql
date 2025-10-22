/*
  Warnings:

  - The values [INGREDIENT,ASSET] on the enum `InventoryType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "InventoryType_new" AS ENUM ('EQUIPMENT', 'UTENSIL', 'SUPPLY', 'ELECTRONIC', 'FURNITURE');
ALTER TABLE "public"."Asset" ALTER COLUMN "assetType" DROP DEFAULT;
ALTER TABLE "Asset" ALTER COLUMN "assetType" TYPE "InventoryType_new" USING ("assetType"::text::"InventoryType_new");
ALTER TYPE "InventoryType" RENAME TO "InventoryType_old";
ALTER TYPE "InventoryType_new" RENAME TO "InventoryType";
DROP TYPE "public"."InventoryType_old";
COMMIT;

-- AlterTable
ALTER TABLE "Asset" ALTER COLUMN "assetType" DROP DEFAULT;
