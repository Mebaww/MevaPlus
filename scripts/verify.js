import prisma from "@/lib/prisma";

async function verifyMigration() {
  console.log('Verifying migration...\n');

  try {
    // Counts before migration (from PurchaseItem)
    const totalPurchaseItems = await prisma.purchaseItem.count({
      where: { isDeleted: false }
    });

    const ingredientItems = await prisma.purchaseItem.count({
      where: { 
        isDeleted: false,
        ingredientId: { not: null }
      }
    });

    const assetItems = await prisma.purchaseItem.count({
      where: { 
        isDeleted: false,
        assetId: { not: null }
      }
    });

    const migratedItems = await prisma.purchaseItem.count({
      where: { 
        isDeleted: false,
        isMigrated: true
      }
    });

    // Counts after migration (new models)
    const ingredientPurchasesCount = await prisma.ingredientPurchase.count();
    const assetPurchasesCount = await prisma.assetPurchase.count();

    console.log('=== BEFORE MIGRATION (PurchaseItem) ===');
    console.log(`Total PurchaseItems: ${totalPurchaseItems}`);
    console.log(`- Ingredient items: ${ingredientItems}`);
    console.log(`- Asset items: ${assetItems}`);
    console.log(`- Migrated items: ${migratedItems}`);
    console.log(`- Unmigrated items: ${totalPurchaseItems - migratedItems}`);

    console.log('\n=== AFTER MIGRATION (New Models) ===');
    console.log(`IngredientPurchases: ${ingredientPurchasesCount}`);
    console.log(`AssetPurchases: ${assetPurchasesCount}`);
    console.log(`Total in new models: ${ingredientPurchasesCount + assetPurchasesCount}`);

    console.log('\n=== VERIFICATION ===');
    
    // Check if all ingredient items were migrated
    if (ingredientItems === ingredientPurchasesCount) {
      console.log('✅ Ingredient purchases migration: SUCCESS');
    } else {
      console.log('❌ Ingredient purchases migration: MISMATCH');
      console.log(`   Expected: ${ingredientItems}, Got: ${ingredientPurchasesCount}`);
    }

    // Check if all asset items were migrated
    if (assetItems === assetPurchasesCount) {
      console.log('✅ Asset purchases migration: SUCCESS');
    } else {
      console.log('❌ Asset purchases migration: MISMATCH');
      console.log(`   Expected: ${assetItems}, Got: ${assetPurchasesCount}`);
    }

    // Check if total matches
    const expectedTotal = ingredientItems + assetItems;
    const actualTotal = ingredientPurchasesCount + assetPurchasesCount;
    
    if (expectedTotal === actualTotal) {
      console.log('✅ Total migration: SUCCESS');
    } else {
      console.log('❌ Total migration: MISMATCH');
      console.log(`   Expected: ${expectedTotal}, Got: ${actualTotal}`);
    }

    // Sample data verification
    console.log('\n=== SAMPLE DATA VERIFICATION ===');
    
    // Check a few sample records
    const sampleIngredientPurchase = await prisma.ingredientPurchase.findFirst({
      include: {
        ingredient: true,
        purchaseOrder: true
      }
    });

    if (sampleIngredientPurchase) {
      console.log('Sample IngredientPurchase:');
      console.log(`- ID: ${sampleIngredientPurchase.id}`);
      console.log(`- Ingredient: ${sampleIngredientPurchase.ingredient.name}`);
      console.log(`- Quantity: ${sampleIngredientPurchase.orderQuantity}`);
      console.log(`- Order: ${sampleIngredientPurchase.purchaseOrder.orderNumber}`);
    }

    const sampleAssetPurchase = await prisma.assetPurchase.findFirst({
      include: {
        asset: true,
        purchaseOrder: true
      }
    });

    if (sampleAssetPurchase) {
      console.log('Sample AssetPurchase:');
      console.log(`- ID: ${sampleAssetPurchase.id}`);
      console.log(`- Asset: ${sampleAssetPurchase.asset.name}`);
      console.log(`- Quantity: ${sampleAssetPurchase.orderQuantity}`);
      console.log(`- Order: ${sampleAssetPurchase.purchaseOrder.orderNumber}`);
    }

  } catch (error) {
    console.error('Verification failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run verification
verifyMigration().catch(console.error);