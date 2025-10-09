-- CreateEnum
CREATE TYPE "VisitType" AS ENUM ('dine_in', 'delivery');

-- AlterTable
ALTER TABLE "Visit" ADD COLUMN     "type" "VisitType" NOT NULL DEFAULT 'dine_in';
