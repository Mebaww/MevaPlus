import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function rollbackMigration() {
  console.log('Starting rollback...');
  
  try {
    // 1. Reset stock movements to point back to PurchaseItem
    const stockMovements = await prisma.stockMovement.findMany({
      where: { ingredientPurchaseId: { not: null } },
      include: { ingredientPurchase: true }
    });

    for (const movement of stockMovements) {
      if (movement.ingredientPurchase) {
        const purchaseItem = await prisma.purchaseItem.findFirst({
          where: { 
            purchaseOrderId: movement.ingredientPurchase.purchaseOrderId,
            ingredientId: movement.ingredientId
          }
        });
        
        if (purchaseItem) {
          await prisma.stockMovement.update({
            where: { id: movement.id },
            data: {
              ingredientPurchaseId: null,
              purchaseItemId: purchaseItem.id
            }
          });
        }
      }
    }

    // 2. Reset asset movements to point back to PurchaseItem
    const assetMovements = await prisma.assetMovement.findMany({
      where: { assetPurchaseId: { not: null } },
      include: { assetPurchase: true }
    });

    for (const movement of assetMovements) {
      if (movement.assetPurchase) {
        const purchaseItem = await prisma.purchaseItem.findFirst({
          where: { 
            purchaseOrderId: movement.assetPurchase.purchaseOrderId,
            assetId: movement.assetId
          }
        });
        
        if (purchaseItem) {
          await prisma.assetMovement.update({
            where: { id: movement.id },
            data: {
              assetPurchaseId: null,
              purchaseItemId: purchaseItem.id
            }
          });
        }
      }
    }

    // 3. Reset migrated flag on PurchaseItems
    await prisma.purchaseItem.updateMany({
      where: { isMigrated: true },
      data: { isMigrated: false }
    });

    // 4. Delete the new purchase records (optional - be careful!)
    // await prisma.ingredientPurchase.deleteMany({});
    // await prisma.assetPurchase.deleteMany({});

    console.log('✅ Rollback completed. Data reset to pre-migration state.');
    
  } catch (error) {
    console.error('❌ Rollback failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Only run if you need to rollback
// rollbackMigration().catch(console.error);
