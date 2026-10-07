-- CreateIndex
CREATE INDEX "Order_restaurantId_status_idx" ON "Order"("restaurantId", "status");

-- CreateIndex
CREATE INDEX "Order_restaurantId_createdAt_idx" ON "Order"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_visitId_idx" ON "Order"("visitId");

-- CreateIndex
CREATE INDEX "Visit_restaurantId_status_idx" ON "Visit"("restaurantId", "status");

-- CreateIndex
CREATE INDEX "Visit_tableId_restaurantId_endedAt_idx" ON "Visit"("tableId", "restaurantId", "endedAt");
