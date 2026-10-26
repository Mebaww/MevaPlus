-- ============================================================================
-- Follow-up to 20261025000000_production_hardening_phase0
--
-- The one-payment-per-visit invariant is enforced with a trigger instead of a
-- unique index so it stays expressible in prisma/schema.prisma (Prisma cannot
-- model a unique index on a foreign key while keeping the relation 1-to-many,
-- and it drops indexes it does not know about on the next migration).
-- ============================================================================

DROP INDEX IF EXISTS "Transaction_one_per_visit_key";

CREATE OR REPLACE FUNCTION meva_enforce_single_visit_transaction()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Transaction"
    WHERE "visitId" = NEW."visitId"
  ) THEN
    RAISE EXCEPTION 'VISIT_ALREADY_PAID: visit % already has a payment transaction', NEW."visitId"
      USING ERRCODE = 'unique_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "Transaction_single_per_visit" ON "Transaction";
CREATE TRIGGER "Transaction_single_per_visit"
BEFORE INSERT ON "Transaction"
FOR EACH ROW
EXECUTE FUNCTION meva_enforce_single_visit_transaction();

-- The composite index supersedes the single-column index on the same prefix.
DROP INDEX IF EXISTS "OrderItem_orderId_idx";
