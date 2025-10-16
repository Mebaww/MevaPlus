/*
  Warnings:

  - You are about to drop the column `isSystem` on the `Unit` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "RestaurantSettings" ADD COLUMN     "trackIngredients" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Unit" DROP COLUMN "isSystem";
