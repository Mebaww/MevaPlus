-- DropForeignKey
ALTER TABLE "public"."Visit" DROP CONSTRAINT "Visit_tableId_fkey";

-- AlterTable
ALTER TABLE "public"."Visit" ALTER COLUMN "tableId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "public"."Visit" ADD CONSTRAINT "Visit_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "public"."Table"("id") ON DELETE SET NULL ON UPDATE CASCADE;
