-- ============================================================================
-- Migration: 20261026000000_audit_fixes
-- 1. PaymentVerification uniqueness across tenant boundary (prevent cross-tenant receipt replay)
-- 2. UserSettings preferredLanguage default to English
-- 3. Relax single visit transaction trigger to permit split tender while visit is active,
--    blocking only insertions on visits that have already ended.
-- ============================================================================

-- 1. PaymentVerification provider + reference globally unique
DROP INDEX IF EXISTS "PaymentVerification_restaurantId_provider_reference_key";
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentVerification_provider_reference_key"
  ON "PaymentVerification"("provider", "reference");

-- 2. UserSettings default preferredLanguage
ALTER TABLE "UserSettings" ALTER COLUMN "preferredLanguage" SET DEFAULT 'English';
UPDATE "UserSettings" SET "preferredLanguage" = 'English' WHERE "preferredLanguage" = 'english';

-- 3. Update transaction guard trigger: allow split payments on active visits,
--    prevent payments against visits that are already closed/ended.
CREATE OR REPLACE FUNCTION meva_enforce_single_visit_transaction()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Visit"
    WHERE "id" = NEW."visitId"
      AND "endedAt" IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'VISIT_ALREADY_CLOSED: visit % is already closed and cannot accept new transactions', NEW."visitId"
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
