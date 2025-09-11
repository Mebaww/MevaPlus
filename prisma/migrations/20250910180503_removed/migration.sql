/*
  Warnings:

  - You are about to drop the column `deletedAt` on the `AddOn` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `AddOn` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `Category` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `Category` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `Dish` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `Dish` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `ModifierGroup` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `ModifierGroup` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `ModifierOption` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `ModifierOption` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `Table` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `Table` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `isDeleted` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."AddOn" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";

-- AlterTable
ALTER TABLE "public"."Category" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";

-- AlterTable
ALTER TABLE "public"."Dish" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";

-- AlterTable
ALTER TABLE "public"."ModifierGroup" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";

-- AlterTable
ALTER TABLE "public"."ModifierOption" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";

-- AlterTable
ALTER TABLE "public"."Table" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";

-- AlterTable
ALTER TABLE "public"."User" DROP COLUMN "deletedAt",
DROP COLUMN "isDeleted";
