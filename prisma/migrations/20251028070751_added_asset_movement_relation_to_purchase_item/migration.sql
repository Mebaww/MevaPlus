-- CreateTable
CREATE TABLE "_AssetMovementToPurchaseItem" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_AssetMovementToPurchaseItem_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_AssetMovementToPurchaseItem_B_index" ON "_AssetMovementToPurchaseItem"("B");

-- AddForeignKey
ALTER TABLE "_AssetMovementToPurchaseItem" ADD CONSTRAINT "_AssetMovementToPurchaseItem_A_fkey" FOREIGN KEY ("A") REFERENCES "AssetMovement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_AssetMovementToPurchaseItem" ADD CONSTRAINT "_AssetMovementToPurchaseItem_B_fkey" FOREIGN KEY ("B") REFERENCES "PurchaseItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
