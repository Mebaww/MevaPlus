-- DropForeignKey
ALTER TABLE "AddOn" DROP CONSTRAINT "AddOn_groupId_fkey";

-- AlterTable
ALTER TABLE "AddOn" ALTER COLUMN "groupId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "AddOn" ADD CONSTRAINT "AddOn_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "AddOnGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
