/*
  Warnings:

  - You are about to drop the column `bussiness_name` on the `Business` table. All the data in the column will be lost.
  - Added the required column `business_name` to the `Business` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Business" DROP COLUMN "bussiness_name",
ADD COLUMN     "business_name" TEXT NOT NULL;
