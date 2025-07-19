/*
  Warnings:

  - You are about to drop the `_DishAddOnGroups` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "_DishAddOnGroups" DROP CONSTRAINT "_DishAddOnGroups_A_fkey";

-- DropForeignKey
ALTER TABLE "_DishAddOnGroups" DROP CONSTRAINT "_DishAddOnGroups_B_fkey";

-- AlterTable
ALTER TABLE "AddOn" ADD COLUMN     "dishId" INTEGER;

-- DropTable
DROP TABLE "_DishAddOnGroups";

-- CreateTable
CREATE TABLE "_DishModifierGroups" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_DishModifierGroups_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_DishModifierGroups_B_index" ON "_DishModifierGroups"("B");

-- AddForeignKey
ALTER TABLE "AddOn" ADD CONSTRAINT "AddOn_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DishModifierGroups" ADD CONSTRAINT "_DishModifierGroups_A_fkey" FOREIGN KEY ("A") REFERENCES "Dish"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DishModifierGroups" ADD CONSTRAINT "_DishModifierGroups_B_fkey" FOREIGN KEY ("B") REFERENCES "AddOnGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
