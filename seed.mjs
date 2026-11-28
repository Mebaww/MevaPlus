import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_OWNER_EMAIL = process.env.SEED_OWNER_EMAIL || "demo@meva.work";
const DEMO_PASSWORD = process.env.SEED_OWNER_PASSWORD || "Demo1234!";
const ENABLED =
  process.env.SEED_DEMO === "1" ||
  (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO !== "0");

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem(items) {
  return items[randomInt(0, items.length - 1)];
}

/**
 * Seeds the default system measurement units (weight, volume, count, length)
 * for a restaurant. Safe to call repeatedly: it skips when system units exist.
 */
async function seedDefaultUnits(restaurantId) {
  const existingUnits = await prisma.unit.findMany({
    where: { restaurantId, isSystem: true },
    select: { id: true },
  });

  if (existingUnits.length > 0) {
    return;
  }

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
}

async function upsertDemoRestaurant() {
  const password = await bcrypt.hash(DEMO_PASSWORD, 12);

  const owner = await prisma.user.upsert({
    where: { email: DEMO_OWNER_EMAIL },
    // Keep the password in sync so re-seeding a demo database always restores
    // the credentials shown on the demo login page.
    update: {
      name: "Demo Owner",
      role: "owner",
      password,
      isDeleted: false,
    },
    create: {
      name: "Demo Owner",
      email: DEMO_OWNER_EMAIL,
      personalPhone: "+251900000000",
      password,
      role: "owner",
    },
  });

  // Prefer the restaurant the demo account is already attached to. The demo
  // database may hold a copy of a real restaurant with orders, tables and
  // analytics; re-pointing the account at a fresh empty restaurant would hide
  // all of it.
  let restaurant = owner.restaurantId
    ? await prisma.restaurant.findUnique({ where: { id: owner.restaurantId } })
    : null;

  if (!restaurant) {
    restaurant = await prisma.restaurant.upsert({
      where: { ownerId: owner.id },
      update: { name: "Demo Restaurant" },
      create: {
        name: "Demo Restaurant",
        primaryPhone: "+251900000000",
        ownerId: owner.id,
      },
    });
  }

  await prisma.user.update({
    where: { id: owner.id },
    data: { restaurantId: restaurant.id },
  });
  await prisma.userSettings.upsert({
    where: { userId: owner.id },
    update: {},
    create: { userId: owner.id },
  });
  await prisma.restaurantSettings.upsert({
    where: { restaurantId: restaurant.id },
    update: {},
    create: { restaurantId: restaurant.id },
  });

  // Staff accounts let a prospective client sign straight into each workspace
  // instead of being limited to the owner view. They share the demo password.
  const domain = DEMO_OWNER_EMAIL.split("@")[1] || "meva.work";
  const staffSeed = [
    { local: "manager", name: "Demo Manager", role: "manager" },
    { local: "waiter", name: "Demo Waiter", role: "waiter" },
    { local: "kitchen", name: "Demo Kitchen", role: "kitchen" },
    { local: "cashier", name: "Demo Cashier", role: "cashier" },
  ];

  for (const staff of staffSeed) {
    await prisma.user.upsert({
      where: { email: `${staff.local}@${domain}` },
      update: {
        name: staff.name,
        role: staff.role,
        password,
        restaurantId: restaurant.id,
        isDeleted: false,
      },
      create: {
        name: staff.name,
        email: `${staff.local}@${domain}`,
        personalPhone: "+251900000000",
        password,
        role: staff.role,
        restaurantId: restaurant.id,
      },
    });
  }

  return { owner, restaurant };
}

async function upsertMenu(restaurantId) {
  const categoryNames = ["Breakfast", "Main Course", "Drinks"];
  const categories = {};

  for (const name of categoryNames) {
    categories[name] = await prisma.category.upsert({
      where: { name_restaurantId_isDeleted: { name, restaurantId, isDeleted: false } },
      update: {},
      create: { name, restaurantId },
    });
  }

  const tableNames = ["T1", "T2", "T3", "T4", "T5", "T6"];
  const tables = [];
  for (const name of tableNames) {
    tables.push(
      await prisma.table.upsert({
        where: { name_restaurantId_isDeleted: { name, restaurantId, isDeleted: false } },
        update: {},
        create: { name, seats: 4, shape: "square", restaurantId },
      })
    );
  }

  const itemSeed = [
    { name: "Ferfir", price: 280, category: "Breakfast" },
    { name: "Shekla Tibs", price: 1250, category: "Main Course" },
    { name: "Kitfo", price: 1000, category: "Main Course" },
    { name: "Shiro", price: 350, category: "Main Course" },
    { name: "Buna", price: 60, category: "Drinks" },
    { name: "Tea", price: 40, category: "Drinks" },
  ];

  const dishes = [];
  for (const item of itemSeed) {
    dishes.push(
      await prisma.dish.upsert({
        where: {
          name_restaurantId_isDeleted: {
            name: item.name,
            restaurantId,
            isDeleted: false,
          },
        },
        update: { price: item.price, available: true },
        create: {
          name: item.name,
          price: item.price,
          image: "/default-logo.png",
          categoryId: categories[item.category].id,
          restaurantId,
        },
      })
    );
  }

  return { categories, tables, dishes };
}

async function seedOrders({ owner, restaurant, tables, dishes }) {
  const existing = await prisma.order.findFirst({
    where: { restaurantId: restaurant.id, offlineId: { startsWith: "seed-" } },
    select: { id: true },
  });

  if (existing) {
    console.log("Demo orders already exist; skipping order generation.");
    return 0;
  }

  const today = new Date();
  let created = 0;

  for (let dayOffset = 90; dayOffset >= 0; dayOffset -= 1) {
    const date = new Date(today);
    date.setDate(date.getDate() - dayOffset);
    const ordersToday = randomInt(3, 9);

    for (let index = 0; index < ordersToday; index += 1) {
      const type = Math.random() < 0.6 ? "dine_in" : "delivery";
      const table = type === "dine_in" ? randomItem(tables) : null;
      const createdAt = new Date(date);
      createdAt.setHours(randomInt(8, 21), randomInt(0, 59), randomInt(0, 59), 0);

      const itemCount = randomInt(1, 4);
      const items = [];
      for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
        const dish = randomItem(dishes);
        const quantity = randomInt(1, 3);
        items.push({
          dishId: dish.id,
          name: dish.name,
          quantity,
          basePrice: dish.price,
          addOnsTotal: 0,
          totalPrice: dish.price * quantity,
        });
      }

      const total = items.reduce((sum, item) => sum + item.totalPrice, 0);
      const offlineId = `seed-${createdAt.toISOString().slice(0, 10)}-${index}`;

      await prisma.order.create({
        data: {
          type,
          status: "completed",
          guests: type === "dine_in" ? randomInt(1, 5) : 1,
          total,
          createdAt,
          userId: owner.id,
          restaurantId: restaurant.id,
          tableId: table?.id || null,
          offlineId,
          items: { create: items },
        },
      });
      created += 1;
    }
  }

  return created;
}

async function main() {
  if (!ENABLED) {
    console.log("Seed skipped. Set SEED_DEMO=1 to seed demo data.");
    return;
  }

  const { owner, restaurant } = await upsertDemoRestaurant();
  await seedDefaultUnits(restaurant.id);

  // A demo database that already holds a real restaurant copy (orders, tables,
  // dishes) must not be polluted with generated seed orders. Only create the
  // sample menu when the restaurant is genuinely empty.
  const existingOrders = await prisma.order.count({
    where: { restaurantId: restaurant.id },
  });

  let tables = [];
  let dishes = [];
  let orders = 0;

  if (existingOrders === 0) {
    const menu = await upsertMenu(restaurant.id);
    tables = menu.tables;
    dishes = menu.dishes;
    orders = await seedOrders({ owner, restaurant, tables, dishes });
  } else {
    console.log(
      `Restaurant #${restaurant.id} already has ${existingOrders} orders; keeping existing data and skipping sample menu/orders.`
    );
  }

  console.log(
    `Seed complete: restaurant #${restaurant.id}, ${dishes.length} dishes, ${tables.length} tables, ${orders} demo orders.`
  );
  console.log(`Demo login (owner): ${DEMO_OWNER_EMAIL} / ${DEMO_PASSWORD}`);
  const domain = DEMO_OWNER_EMAIL.split("@")[1] || "meva.work";
  for (const role of ["manager", "waiter", "kitchen", "cashier"]) {
    console.log(`Demo login (${role}): ${role}@${domain} / ${DEMO_PASSWORD}`);
  }
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
