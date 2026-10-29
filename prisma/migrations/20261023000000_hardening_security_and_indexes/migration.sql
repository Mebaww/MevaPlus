-- Session revocation support
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Invite tokens: replace guessable sequential IDs with random tokens
ALTER TABLE "Invite" ADD COLUMN "token" TEXT;
UPDATE "Invite"
SET "token" = md5(random()::text || clock_timestamp()::text || "id"::text)
WHERE "token" IS NULL;
ALTER TABLE "Invite" ALTER COLUMN "token" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "Invite_token_key" ON "Invite"("token");
CREATE INDEX IF NOT EXISTS "Invite_restaurantId_accepted_idx" ON "Invite"("restaurantId", "accepted");

-- Offline order idempotency
ALTER TABLE "Order" ADD COLUMN "offlineId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Order_restaurantId_offlineId_key" ON "Order"("restaurantId", "offlineId");

-- Verified payment receipts
CREATE TABLE "PaymentVerification" (
    "id" SERIAL NOT NULL,
    "restaurantId" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "payerName" TEXT,
    "status" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" TIMESTAMP(3),
    "visitId" INTEGER,

    CONSTRAINT "PaymentVerification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PaymentVerification_restaurantId_provider_reference_key"
    ON "PaymentVerification"("restaurantId", "provider", "reference");
CREATE INDEX IF NOT EXISTS "PaymentVerification_restaurantId_verifiedAt_idx"
    ON "PaymentVerification"("restaurantId", "verifiedAt");
CREATE INDEX IF NOT EXISTS "PaymentVerification_visitId_idx" ON "PaymentVerification"("visitId");

ALTER TABLE "PaymentVerification"
    ADD CONSTRAINT "PaymentVerification_restaurantId_fkey"
    FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentVerification"
    ADD CONSTRAINT "PaymentVerification_visitId_fkey"
    FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Query indexes for tenant/time scoped access
CREATE INDEX IF NOT EXISTS "Table_restaurantId_status_idx" ON "Table"("restaurantId", "status");
CREATE INDEX IF NOT EXISTS "Section_restaurantId_isDeleted_idx" ON "Section"("restaurantId", "isDeleted");
CREATE INDEX IF NOT EXISTS "Order_restaurantId_status_createdAt_idx" ON "Order"("restaurantId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_visitId_idx" ON "Order"("visitId");
CREATE INDEX IF NOT EXISTS "Order_tableId_idx" ON "Order"("tableId");
CREATE INDEX IF NOT EXISTS "Dish_restaurantId_isDeleted_available_idx" ON "Dish"("restaurantId", "isDeleted", "available");
CREATE INDEX IF NOT EXISTS "Dish_categoryId_idx" ON "Dish"("categoryId");
CREATE INDEX IF NOT EXISTS "Category_restaurantId_isDeleted_idx" ON "Category"("restaurantId", "isDeleted");
CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE INDEX IF NOT EXISTS "OrderItem_dishId_idx" ON "OrderItem"("dishId");
CREATE INDEX IF NOT EXISTS "OrderItemAddOn_orderItemId_idx" ON "OrderItemAddOn"("orderItemId");
CREATE INDEX IF NOT EXISTS "OrderItemAddOn_addOnId_idx" ON "OrderItemAddOn"("addOnId");
CREATE INDEX IF NOT EXISTS "OrderItemModifierOption_orderItemId_idx" ON "OrderItemModifierOption"("orderItemId");
CREATE INDEX IF NOT EXISTS "OrderItemModifierOption_modifierOptionId_idx" ON "OrderItemModifierOption"("modifierOptionId");
CREATE INDEX IF NOT EXISTS "OrderItemModifierOption_modifierGroupId_idx" ON "OrderItemModifierOption"("modifierGroupId");
CREATE INDEX IF NOT EXISTS "Visit_restaurantId_status_endedAt_idx" ON "Visit"("restaurantId", "status", "endedAt");
CREATE INDEX IF NOT EXISTS "Visit_tableId_idx" ON "Visit"("tableId");
CREATE INDEX IF NOT EXISTS "Shift_userId_endTime_idx" ON "Shift"("userId", "endTime");
CREATE INDEX IF NOT EXISTS "Shift_restaurantId_startTime_idx" ON "Shift"("restaurantId", "startTime");
CREATE INDEX IF NOT EXISTS "Transaction_visitId_idx" ON "Transaction"("visitId");
CREATE INDEX IF NOT EXISTS "Transaction_restaurantId_createdAt_idx" ON "Transaction"("restaurantId", "createdAt");
CREATE INDEX IF NOT EXISTS "Transaction_shiftId_idx" ON "Transaction"("shiftId");
CREATE INDEX IF NOT EXISTS "ModifierGroup_restaurantId_isDeleted_idx" ON "ModifierGroup"("restaurantId", "isDeleted");
CREATE INDEX IF NOT EXISTS "ModifierOption_modifierGroupId_idx" ON "ModifierOption"("modifierGroupId");
CREATE INDEX IF NOT EXISTS "AddOn_restaurantId_isDeleted_idx" ON "AddOn"("restaurantId", "isDeleted");
