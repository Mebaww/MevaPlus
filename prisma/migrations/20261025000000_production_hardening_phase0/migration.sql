-- ============================================================================
-- Production hardening, phase 0
--
-- 1. Reconciles schema drift left over from the "remove waiter PIN" feature.
-- 2. Replaces isDeleted-based unique keys with partial unique indexes so a
--    name can be reused and deleted more than once.
-- 3. Adds a partial unique index guaranteeing one open visit per table.
-- 4. Enforces one payment transaction per visit.
-- 5. Backfills Visit."paidAt" for historical rows.
-- 6. Makes "Order"."total" a derived value maintained by a trigger.
-- 7. Adds money/quantity CHECK constraints and missing query indexes.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. PIN removal drift (the schema dropped pinCode but no migration ran)
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS "User_pinCode_restaurantId_name_isDeleted_key";
ALTER TABLE "User" DROP COLUMN IF EXISTS "pinCode";

-- ---------------------------------------------------------------------------
-- 2. Soft-delete aware uniqueness
--
--    @@unique([name, restaurantId, isDeleted]) only allows one live row and
--    one deleted row per name, so deleting the same name twice raised P2002.
--    Partial unique indexes enforce uniqueness among active rows only.
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS "User_restaurantId_name_isDeleted_key";
DROP INDEX IF EXISTS "Table_name_restaurantId_isDeleted_key";
DROP INDEX IF EXISTS "Section_name_restaurantId_isDeleted_key";
DROP INDEX IF EXISTS "Dish_name_restaurantId_isDeleted_key";
DROP INDEX IF EXISTS "Category_name_restaurantId_isDeleted_key";
DROP INDEX IF EXISTS "AddOn_name_restaurantId_isDeleted_key";
DROP INDEX IF EXISTS "ModifierGroup_name_restaurantId_isDeleted_key";
DROP INDEX IF EXISTS "ModifierOption_name_modifierGroupId_isDeleted_key";

CREATE UNIQUE INDEX IF NOT EXISTS "User_restaurantId_name_active_key"
  ON "User" ("restaurantId", "name")
  WHERE "isDeleted" = false AND "restaurantId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "Table_name_restaurantId_active_key"
  ON "Table" ("name", "restaurantId")
  WHERE "isDeleted" = false;

CREATE UNIQUE INDEX IF NOT EXISTS "Section_name_restaurantId_active_key"
  ON "Section" ("name", "restaurantId")
  WHERE "isDeleted" = false;

CREATE UNIQUE INDEX IF NOT EXISTS "Dish_name_restaurantId_active_key"
  ON "Dish" ("name", "restaurantId")
  WHERE "isDeleted" = false;

CREATE UNIQUE INDEX IF NOT EXISTS "Category_name_restaurantId_active_key"
  ON "Category" ("name", "restaurantId")
  WHERE "isDeleted" = false;

CREATE UNIQUE INDEX IF NOT EXISTS "AddOn_name_restaurantId_active_key"
  ON "AddOn" ("name", "restaurantId")
  WHERE "isDeleted" = false;

CREATE UNIQUE INDEX IF NOT EXISTS "ModifierGroup_name_restaurantId_active_key"
  ON "ModifierGroup" ("name", "restaurantId")
  WHERE "isDeleted" = false;

CREATE UNIQUE INDEX IF NOT EXISTS "ModifierOption_name_modifierGroupId_active_key"
  ON "ModifierOption" ("name", "modifierGroupId")
  WHERE "isDeleted" = false;

-- ---------------------------------------------------------------------------
-- 3. One open visit per table
--
--    Older duplicates (if any) are closed before the index is created so the
--    migration is safe on databases that already suffered the race.
-- ---------------------------------------------------------------------------
WITH ranked AS (
  SELECT "id",
         ROW_NUMBER() OVER (
           PARTITION BY "tableId"
           ORDER BY "startedAt" DESC, "id" DESC
         ) AS rn
  FROM "Visit"
  WHERE "tableId" IS NOT NULL AND "endedAt" IS NULL
)
UPDATE "Visit" v
SET "status" = 'closed',
    "endedAt" = COALESCE(v."paidAt", v."startedAt")
FROM ranked r
WHERE v."id" = r."id" AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "Visit_one_open_per_table_key"
  ON "Visit" ("tableId")
  WHERE "tableId" IS NOT NULL AND "endedAt" IS NULL;

-- ---------------------------------------------------------------------------
-- 4. One payment transaction per visit
--
--    The state machine already rejects a second payment; this makes the
--    invariant impossible to violate even under a code path regression.
--    Historical duplicates are folded into the earliest transaction.
-- ---------------------------------------------------------------------------
WITH ranked AS (
  SELECT "id",
         SUM("amount") OVER (PARTITION BY "visitId") AS visit_total,
         ROW_NUMBER() OVER (
           PARTITION BY "visitId"
           ORDER BY "createdAt" ASC, "id" ASC
         ) AS rn
  FROM "Transaction"
)
UPDATE "Transaction" t
SET "amount" = r.visit_total
FROM ranked r
WHERE t."id" = r."id" AND r.rn = 1;

WITH ranked AS (
  SELECT "id",
         ROW_NUMBER() OVER (
           PARTITION BY "visitId"
           ORDER BY "createdAt" ASC, "id" ASC
         ) AS rn
  FROM "Transaction"
)
DELETE FROM "Transaction" t
USING ranked r
WHERE t."id" = r."id" AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "Transaction_one_per_visit_key"
  ON "Transaction" ("visitId");

-- ---------------------------------------------------------------------------
-- 5. Backfill "paidAt" for historical paid/closed visits
-- ---------------------------------------------------------------------------
UPDATE "Visit" v
SET "paidAt" = COALESCE(
  (SELECT MAX(t."createdAt") FROM "Transaction" t WHERE t."visitId" = v."id"),
  v."endedAt",
  v."startedAt"
)
WHERE v."paidAt" IS NULL
  AND v."status" IN ('paid', 'closed');

-- ---------------------------------------------------------------------------
-- 6. "Order"."total" is derived from its non-voided items
--
--    Any insert/update/delete of an order item recalculates the parent total,
--    so the value can never drift from the item rows again.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION meva_recalculate_order_total()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_order_id INTEGER;
BEGIN
  target_order_id := COALESCE(NEW."orderId", OLD."orderId");

  UPDATE "Order" o
  SET "total" = COALESCE(
    (
      SELECT SUM(oi."totalPrice")
      FROM "OrderItem" oi
      WHERE oi."orderId" = target_order_id
        AND oi."isVoided" = false
    ),
    0
  )
  WHERE o."id" = target_order_id;

  IF TG_OP = 'UPDATE' AND OLD."orderId" IS DISTINCT FROM NEW."orderId" THEN
    UPDATE "Order" o
    SET "total" = COALESCE(
      (
        SELECT SUM(oi."totalPrice")
        FROM "OrderItem" oi
        WHERE oi."orderId" = OLD."orderId"
          AND oi."isVoided" = false
      ),
      0
    )
    WHERE o."id" = OLD."orderId";
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS "OrderItem_sync_order_total" ON "OrderItem";
CREATE TRIGGER "OrderItem_sync_order_total"
AFTER INSERT OR DELETE OR UPDATE OF "totalPrice", "isVoided", "orderId"
ON "OrderItem"
FOR EACH ROW
EXECUTE FUNCTION meva_recalculate_order_total();

-- Reconcile any pre-existing drift once.
UPDATE "Order" o
SET "total" = COALESCE(
  (
    SELECT SUM(oi."totalPrice")
    FROM "OrderItem" oi
    WHERE oi."orderId" = o."id"
      AND oi."isVoided" = false
  ),
  0
)
WHERE o."total" IS DISTINCT FROM COALESCE(
  (
    SELECT SUM(oi."totalPrice")
    FROM "OrderItem" oi
    WHERE oi."orderId" = o."id"
      AND oi."isVoided" = false
  ),
  0
);

-- ---------------------------------------------------------------------------
-- 7. Money and quantity invariants
-- ---------------------------------------------------------------------------
ALTER TABLE "Order" DROP CONSTRAINT IF EXISTS "Order_total_non_negative";
ALTER TABLE "Order" ADD CONSTRAINT "Order_total_non_negative" CHECK ("total" >= 0);

ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_amounts_non_negative";
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_amounts_non_negative"
  CHECK ("basePrice" >= 0 AND "addOnsTotal" >= 0 AND "totalPrice" >= 0);

ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_quantity_positive";
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_quantity_positive" CHECK ("quantity" > 0);

ALTER TABLE "Transaction" DROP CONSTRAINT IF EXISTS "Transaction_amount_positive";
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_amount_positive" CHECK ("amount" > 0);

ALTER TABLE "PaymentVerification" DROP CONSTRAINT IF EXISTS "PaymentVerification_amount_non_negative";
ALTER TABLE "PaymentVerification" ADD CONSTRAINT "PaymentVerification_amount_non_negative"
  CHECK ("amount" >= 0);

ALTER TABLE "OrderItemAddOn" DROP CONSTRAINT IF EXISTS "OrderItemAddOn_values_valid";
ALTER TABLE "OrderItemAddOn" ADD CONSTRAINT "OrderItemAddOn_values_valid"
  CHECK ("price" >= 0 AND "quantity" > 0);

-- ---------------------------------------------------------------------------
-- 8. Query indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS "Order_restaurantId_createdAt_idx" ON "Order" ("restaurantId", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_restaurantId_visitId_idx" ON "Order" ("restaurantId", "visitId");
CREATE INDEX IF NOT EXISTS "OrderItem_orderId_isVoided_idx" ON "OrderItem" ("orderId", "isVoided");
CREATE INDEX IF NOT EXISTS "Visit_restaurantId_tableId_endedAt_idx"
  ON "Visit" ("restaurantId", "tableId", "endedAt");
CREATE INDEX IF NOT EXISTS "Visit_restaurantId_paidAt_idx" ON "Visit" ("restaurantId", "paidAt");
CREATE INDEX IF NOT EXISTS "User_restaurantId_isDeleted_idx" ON "User" ("restaurantId", "isDeleted");
CREATE INDEX IF NOT EXISTS "Table_restaurantId_isDeleted_idx" ON "Table" ("restaurantId", "isDeleted");
