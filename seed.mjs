import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const restaurantId = 5;
  console.log(`🔍 Checking and seeding default units for restaurant ${restaurantId}...`);

  const existingUnits = await prisma.unit.findMany({
    where: { restaurantId, isSystem: true },
  });

  if (existingUnits.length > 0) {
    console.log("⚠️ System units already exist — skipping seeding.");
    return;
  }

  console.log("🌱 No system units found. Seeding default measurement units...");

  await prisma.$transaction(async (tx) => {
    // --- WEIGHT ---
    const kg = await tx.unit.create({
      data: {
        name: "Kilogram",
        symbol: "kg",
        unitType: "WEIGHT",
        isBaseUnit: true,
        isDefault: true,
        isSystem: true,
        restaurantId,
      },
    });

    await tx.unit.createMany({
      data: [
        { name: "Gram", symbol: "g", unitType: "WEIGHT", baseUnitId: kg.id, conversionFactor: 0.001, isSystem: true, restaurantId },
        { name: "Milligram", symbol: "mg", unitType: "WEIGHT", baseUnitId: kg.id, conversionFactor: 0.000001, isSystem: true, restaurantId },
        { name: "Pound", symbol: "lb", unitType: "WEIGHT", baseUnitId: kg.id, conversionFactor: 0.453592, isSystem: true, restaurantId },
        { name: "Ounce", symbol: "oz", unitType: "WEIGHT", baseUnitId: kg.id, conversionFactor: 0.0283495, isSystem: true, restaurantId },
      ],
    });

    // --- VOLUME ---
    const liter = await tx.unit.create({
      data: {
        name: "Liter",
        symbol: "L",
        unitType: "VOLUME",
        isBaseUnit: true,
        isDefault: true,
        isSystem: true,
        restaurantId,
      },
    });

    await tx.unit.createMany({
      data: [
        { name: "Milliliter", symbol: "ml", unitType: "VOLUME", baseUnitId: liter.id, conversionFactor: 0.001, isSystem: true, restaurantId },
        { name: "Cup", symbol: "cup", unitType: "VOLUME", baseUnitId: liter.id, conversionFactor: 0.24, isSystem: true, restaurantId },
        { name: "Tablespoon", symbol: "tbsp", unitType: "VOLUME", baseUnitId: liter.id, conversionFactor: 0.015, isSystem: true, restaurantId },
        { name: "Teaspoon", symbol: "tsp", unitType: "VOLUME", baseUnitId: liter.id, conversionFactor: 0.005, isSystem: true, restaurantId },
        { name: "Gallon", symbol: "gal", unitType: "VOLUME", baseUnitId: liter.id, conversionFactor: 3.78541, isSystem: true, restaurantId },
        { name: "Quart", symbol: "qt", unitType: "VOLUME", baseUnitId: liter.id, conversionFactor: 0.946353, isSystem: true, restaurantId },
      ],
    });

    // --- COUNT ---
    const piece = await tx.unit.create({
      data: {
        name: "Piece",
        symbol: "pc",
        unitType: "COUNT",
        isBaseUnit: true,
        isDefault: true,
        isSystem: true,
        restaurantId,
      },
    });

    await tx.unit.createMany({
      data: [
        { name: "Dozen", symbol: "dz", unitType: "COUNT", baseUnitId: piece.id, conversionFactor: 12, isSystem: true, restaurantId },
        { name: "Pack", symbol: "pk", unitType: "COUNT", baseUnitId: piece.id, conversionFactor: 1, isSystem: true, restaurantId },
        { name: "Box", symbol: "bx", unitType: "COUNT", baseUnitId: piece.id, conversionFactor: 1, isSystem: true, restaurantId },
        { name: "Set", symbol: "set", unitType: "COUNT", baseUnitId: piece.id, conversionFactor: 1, isSystem: true, restaurantId },
        { name: "Slice", symbol: "slice", unitType: "COUNT", baseUnitId: piece.id, conversionFactor: 1, isSystem: true, restaurantId },
        { name: "Pinch", symbol: "pinch", unitType: "COUNT", baseUnitId: piece.id, conversionFactor: 1, isSystem: true, restaurantId },
      ],
    });

    // --- LENGTH ---
    const meter = await tx.unit.create({
      data: {
        name: "Meter",
        symbol: "m",
        unitType: "LENGTH",
        isBaseUnit: true,
        isDefault: true,
        isSystem: true,
        restaurantId,
      },
    });

    await tx.unit.createMany({
      data: [
        { name: "Centimeter", symbol: "cm", unitType: "LENGTH", baseUnitId: meter.id, conversionFactor: 0.01, isSystem: true, restaurantId },
        { name: "Millimeter", symbol: "mm", unitType: "LENGTH", baseUnitId: meter.id, conversionFactor: 0.001, isSystem: true, restaurantId },
        { name: "Inch", symbol: "in", unitType: "LENGTH", baseUnitId: meter.id, conversionFactor: 0.0254, isSystem: true, restaurantId },
      ],
    });
  });

  console.log("✅ Default units successfully seeded!");
}

main()
  .catch((e) => {
    console.error("❌ Error seeding units:", e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
