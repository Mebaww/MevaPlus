/*
  Warnings:

  - A unique constraint covering the columns `[pinCode,tenantId]` on the table `User` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "public"."UserSettings" DROP CONSTRAINT "UserSettings_userId_fkey";

-- AlterTable
ALTER TABLE "public"."UserSettings" ALTER COLUMN "preferredLanguage" SET DEFAULT 'english';

-- CreateIndex
CREATE UNIQUE INDEX "User_pinCode_tenantId_key" ON "public"."User"("pinCode", "tenantId");

-- AddForeignKey
ALTER TABLE "public"."UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
