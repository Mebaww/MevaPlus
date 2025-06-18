/*
  Warnings:

  - You are about to drop the column `name` on the `Business` table. All the data in the column will be lost.
  - Added the required column `bussiness_name` to the `Business` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Business" DROP COLUMN "name",
ADD COLUMN     "bussiness_name" TEXT NOT NULL;
