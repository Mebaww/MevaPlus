/*
  Warnings:

  - The values [unpaid] on the enum `VisitStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "public"."VisitStatus_new" AS ENUM ('active', 'billing', 'paid', 'closed');
ALTER TABLE "public"."Visit" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Visit" ALTER COLUMN "status" TYPE "public"."VisitStatus_new" USING ("status"::text::"public"."VisitStatus_new");
ALTER TYPE "public"."VisitStatus" RENAME TO "VisitStatus_old";
ALTER TYPE "public"."VisitStatus_new" RENAME TO "VisitStatus";
DROP TYPE "public"."VisitStatus_old";
ALTER TABLE "public"."Visit" ALTER COLUMN "status" SET DEFAULT 'active';
COMMIT;
