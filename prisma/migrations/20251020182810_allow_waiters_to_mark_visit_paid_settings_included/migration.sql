-- AlterTable
ALTER TABLE "RestaurantSettings" ADD COLUMN IF NOT EXISTS "waiterCanMarkVisitAsPaid" BOOLEAN NOT NULL DEFAULT false;
