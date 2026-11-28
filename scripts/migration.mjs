import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function migrateToSeparatePurchases() {
  console.log('Starting migration to separate purchase models...');
  
  try {
    // 1. Get all existing purchase items that haven't been migrated
    const existingItems = await prisma.purchaseItem.findMany({
      include: {
        purchaseOrder: true,
        ingredient: true,
        asset: true,
        unit: true,
        stockMovements: {
          include: {
            ingredient: true
          },
        },
        assetMovements: true
      },
      where: { 
        isDeleted: false,
        isMigrated: false 
      },
      orderBy: { id: 'asc' }
    });

    console.log(`Found ${existingItems.length} purchase items to migrate`);

    let ingredientCount = 0;
    let assetCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    // 2. Migrate each item to the appropriate new model
    for (const item of existingItems) {
      try {
        if (item.ingredientId && item.ingredient) {
          // Migrate to IngredientPurchase
          const newIngredientPurchase = await prisma.ingredientPurchase.create({
            data: {
              purchaseOrderId: item.purchaseOrderId,
              ingredientId: item.ingredientId,
              orderQuantity: item.orderQuantity,
              receivedQuantity: item.receivedQuantity || item.orderQuantity,
              unitId: item.unitId,
              unitCost: item.unitCost,
              totalCost: item.totalCost,
              batchNumber: item.stockMovements[0]?.batchNumber || null,
              expiryDate: item.stockMovements[0]?.expiryDate || null,
              createdAt: item.purchaseOrder?.orderDate || new Date(),
             
            }
          });

          // Migrate stock movements to reference the new IngredientPurchase
          for (const movement of item.stockMovements) {
            await prisma.stockMovement.update({
              where: { id: movement.id },
              data: {
                purchaseItemId: null, // Remove reference to old model
                ingredientPurchaseId: newIngredientPurchase.id // Link to new model
              }
            });
          }

          ingredientCount++;
          console.log(`✅ Migrated ingredient purchase: ${item.id} -> ${newIngredientPurchase.id}`);

        } else if (item.assetId && item.asset) {
          // Migrate to AssetPurchase
          const newAssetPurchase = await prisma.assetPurchase.create({
            data: {
              purchaseOrderId: item.purchaseOrderId,
              assetId: item.assetId,
              orderQuantity: Math.floor(item.orderQuantity), // Assets are whole numbers
              unitCost: item.unitCost,
              totalCost: item.totalCost,
              serialNumber: item.asset.serialNumber,
              location: item.asset.location,
              createdAt: item.purchaseOrder?.orderDate || new Date(),
             
            }
          });

          // Migrate asset movements to reference the new AssetPurchase
          for (const movement of item.assetMovements) {
            await prisma.assetMovement.update({
              where: { id: movement.id },
              data: {
                purchaseItemId: null, // Remove reference to old model
                assetPurchaseId: newAssetPurchase.id // Link to new model
              }
            });
          }

          // Update asset quantity if this purchase was received
          if (item.receivedQuantity > 0) {
            await prisma.asset.update({
              where: { id: item.assetId },
              data: {
                quantity: {
                  increment: Math.floor(item.receivedQuantity)
                }
              }
            });
          }

          assetCount++;
          console.log(`✅ Migrated asset purchase: ${item.id} -> ${newAssetPurchase.id}`);

        } else {
          console.log(`⚠️ Skipping item ${item.id} - no ingredient or asset reference`);
          skippedCount++;
          continue;
        }

        // 3. Mark the old item as migrated
        await prisma.purchaseItem.update({
          where: { id: item.id },
          data: { 
            isMigrated: true,
           
          }
        });

      } catch (error) {
        console.error(`❌ Failed to migrate item ${item.id}:`, error.message);
        errorCount++;
      }
    }

    // 4. Verification and summary
    console.log('\n=== Migration Summary ===');
    console.log(`✅ IngredientPurchases created: ${ingredientCount}`);
    console.log(`✅ AssetPurchases created: ${assetCount}`);
    console.log(`⚠️ Items skipped: ${skippedCount}`);
    console.log(`❌ Errors: ${errorCount}`);
    console.log(`📊 Total processed: ${ingredientCount + assetCount + skippedCount + errorCount}`);

    // 5. Final verification counts
    const finalIngredientCount = await prisma.ingredientPurchase.count();
    const finalAssetCount = await prisma.assetPurchase.count();
    const remainingItems = await prisma.purchaseItem.count({
      where: { isMigrated: false, isDeleted: false }
    });

    console.log('\n=== Final Counts ===');
    console.log(`📦 Total IngredientPurchases: ${finalIngredientCount}`);
    console.log(`🖥️ Total AssetPurchases: ${finalAssetCount}`);
    console.log(`📋 Remaining unmigrated items: ${remainingItems}`);

    if (remainingItems === 0) {
      console.log('🎉 Migration completed successfully!');
    } else {
      console.log('⚠️ Some items remain unmigrated. Check logs above.');
    }

  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the migration
migrateToSeparatePurchases().catch(console.error);