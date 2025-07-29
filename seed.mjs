import { PrismaClient } from "@prisma/client";
import { addDays, subDays, setHours, setMinutes, setSeconds, setMilliseconds, isWeekend, formatISO, addHours } from 'date-fns';

const prisma = new PrismaClient();

async function main() {
  console.log("Starting database seeding (inserting in batches)...");

  const businessId = 2;
  const userId = 4; // Assuming this user already exists
  const tables = [7, 8, 9, 10, 11, 12, 13, 14];

  // ONLY these dishes will be used, based on your clarification
  const dishes = [
    {
      id: 6,
      name: "Ferfir",
      price: 280,
      directAddOns: [],
      modifierGroups: [],
      category: "Breakfast" // Placeholder category
    },
    {
      id: 7,
      name: "Shekla Tibs",
      price: 1250,
      directAddOns: [],
      modifierGroups: [],
      category: "Main Course"
    },
    {
      id: 8,
      name: "Buna",
      price: 60,
      directAddOns: [],
      modifierGroups: [],
      category: "Drinks"
    },
    {
      id: 9,
      name: "Kitfo",
      price: 1000,
      directAddOns: [
        { id: 2, name: "Kocho", price: 70 }, // Assuming AddOn ID 2 exists
        { id: 3, name: "Injera", price: 40 }, // Assuming AddOn ID 3 exists
      ],
      modifierGroups: [],
      category: "Main Course"
    },
    {
      id: 10,
      name: "Shiro",
      price: 350,
      directAddOns: [],
      modifierGroups: [
        {
          id: 6, // Assuming ModifierGroup ID 6 exists
          name: "type",
          required: true,
          options: [
            { id: 13, name: "yale kebe", price: 0 }, // Assuming ModifierOption ID 13 exists
            { id: 14, name: "be kibe", price: 100 }, // Assuming ModifierOption ID 14 exists
            { id: 15, name: "shiro be sega", price: 140 }, // Assuming ModifierOption ID 15 exists
          ],
        },
      ],
      category: "Main Course"
    },
  ];

  const randomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const randomWeightedElement = (elementsWithWeights) => {
    const totalWeight = elementsWithWeights.reduce((sum, item) => sum + item.weight, 0);
    let randomNum = Math.random() * totalWeight;
    for (const item of elementsWithWeights) {
      if (randomNum < item.weight) {
        return item.value;
      }
      randomNum -= item.weight;
    }
    return elementsWithWeights[elementsWithWeights.length - 1].value; // Fallback
  };

  // Generate data for the last 15 months to ensure full year coverage + some buffer
  const today = new Date();
  const startDate = subDays(today, 365 + 90); // ~15 months ago
  const numberOfDays = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  let ordersCount = 0;
  const BATCH_SIZE = 200; // Number of orders to process per transaction batch
  let orderBatchData = []; // To accumulate order data before transaction

  try {
    console.log(`Generating orders for approx. ${numberOfDays} days in batches of ${BATCH_SIZE}...`);

    for (let d = 0; d <= numberOfDays; d++) {
      const currentDay = addDays(startDate, d);
      const isWknd = isWeekend(currentDay);

      const ordersPerDay = isWknd
        ? Math.floor(Math.random() * 20) + 15
        : Math.floor(Math.random() * 10) + 8;

      for (let i = 0; i < ordersPerDay; i++) {
        const type = randomWeightedElement([
          { value: "dine_in", weight: isWknd ? 0.7 : 0.5 },
          { value: "delivery", weight: isWknd ? 0.3 : 0.5 },
        ]);
        const status = "completed";
        const guests = type === "dine_in" ? Math.floor(Math.random() * 5) + 1 : 1;
        const tableId = type === "dine_in" ? randomElement(tables) : null;

        let hour;
        const timeRandom = Math.random();
        if (timeRandom < 0.4) {
          hour = Math.floor(Math.random() * 3) + 12;
        } else if (timeRandom < 0.8) {
          hour = Math.floor(Math.random() * 4) + 18;
        } else {
          hour = Math.floor(Math.random() * 8) + 8;
          if (hour > 21) hour = Math.floor(Math.random() * 3) + 22;
        }

        const createdAt = setMilliseconds(setSeconds(setMinutes(setHours(currentDay, hour), Math.floor(Math.random() * 60)), Math.floor(Math.random() * 60)), Math.floor(Math.random() * 1000));

        const numItems = Math.floor(Math.random() * 5) + 1;
        const items = [];

        for (let j = 0; j < numItems; j++) {
          const dish = randomElement(dishes);
          const quantity = Math.floor(Math.random() * 3) + 1;

          const addOns = [];
          if (dish.directAddOns.length > 0) {
            const count = Math.floor(Math.random() * (dish.directAddOns.length + 1));
            const shuffledAddOns = [...dish.directAddOns].sort(() => 0.5 - Math.random());
            for (let k = 0; k < count; k++) {
              const addon = shuffledAddOns[k];
              addOns.push({
                addOnId: addon.id,
                name: addon.name,
                price: addon.price,
                quantity: Math.floor(Math.random() * 2) + 1,
              });
            }
          }

          const modifiers = [];
          for (const group of dish.modifierGroups) {
            const option = randomElement(group.options);
            modifiers.push({
              groupId: group.id,
              options: [
                {
                  id: option.id,
                  modifierOptionId: option.id,
                  name: option.name,
                  price: option.price,
                  quantity: 1,
                },
              ],
            });
          }

          const basePrice = dish.price;
          const addOnsTotal = addOns.reduce((acc, a) => acc + a.price * a.quantity, 0);
          const modifiersTotal = modifiers.reduce(
            (acc, m) => acc + m.options.reduce((oacc, o) => oacc + o.price * o.quantity, 0),
            0
          );
          const totalPrice = (basePrice + addOnsTotal + modifiersTotal) * quantity;

          items.push({
            dishId: dish.id,
            name: dish.name,
            quantity,
            basePrice,
            addOns,
            addOnsTotal,
            modifiers,
            totalPrice,
            note: null,
          });
        }

        const orderTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);

        // Collect order data for the current batch
        orderBatchData.push({
          type, status, guests, total: orderTotal, createdAt, tableId, itemsData: items
        });

        // If batch is full or it's the last order of the last day, process the batch
        if (orderBatchData.length >= BATCH_SIZE || (d === numberOfDays && i === ordersPerDay - 1 && orderBatchData.length > 0)) {
          try {
            await prisma.$transaction(async (tx) => {
              for (const orderData of orderBatchData) {
                let visitId = null;

                if (orderData.type === "dine_in" && orderData.tableId) {
                  const existingVisit = await tx.visit.findFirst({
                    where: {
                      tableId: orderData.tableId,
                      businessId,
                      endedAt: null,
                    },
                  });

                  if (existingVisit) {
                    visitId = existingVisit.id;
                  } else {
                    const newVisit = await tx.visit.create({
                      data: {
                        tableId: orderData.tableId,
                        businessId,
                        startedAt: orderData.createdAt,
                        endedAt: addHours(orderData.createdAt, Math.floor(Math.random() * 3) + 1),
                      },
                    });
                    visitId = newVisit.id;
                  }
                }

                const createdOrder = await tx.order.create({
                  data: {
                    type: orderData.type,
                    status: orderData.status,
                    guests: orderData.guests,
                    total: orderData.total,
                    createdAt: orderData.createdAt,
                    ...(orderData.tableId && { table: { connect: { id: orderData.tableId } } }),
                    ...(visitId && { visit: { connect: { id: visitId } } }),
                    user: { connect: { id: userId } },
                    business: { connect: { id: businessId } },
                    items: {
                      create: orderData.itemsData.map((item) => ({
                        dishId: item.dishId,
                        name: item.name,
                        quantity: item.quantity,
                        basePrice: item.basePrice,
                        addOnsTotal: item.addOnsTotal,
                        totalPrice: item.totalPrice,
                        note: item.note,
                        addOns: {
                          create: item.addOns.map((addon) => ({
                            addOnId: addon.addOnId,
                            quantity: addon.quantity,
                            name: addon.name,
                            price: addon.price,
                          })),
                        },
                        modifierSelections: {
                          create: item.modifiers.flatMap((group) =>
                            group.options.map((opt) => ({
                              modifierOption: { connect: { id: opt.modifierOptionId } },
                              quantity: opt.quantity,
                              modifierGroup: { connect: { id: group.groupId } },
                            }))
                          ),
                        },
                      })),
                    },
                  },
                });

                if (orderData.type === "dine_in" && orderData.tableId) {
                  const currentVisit = visitId ? await tx.visit.findUnique({ where: { id: visitId } }) : null;
                  await tx.table.update({
                    where: { id: orderData.tableId },
                    data: {
                      status: currentVisit && !currentVisit.endedAt ? "on_dine" : "available",
                      orderId: createdOrder.id,
                    },
                  });
                }
                ordersCount++; // Increment total count after each order in batch
              }
            }, { timeout: 60000 }); // Timeout for each batch transaction (60 seconds)

            console.log(`Seeded ${ordersCount} orders (batch committed)...`);
            orderBatchData = []; // Clear batch after successful commit
          } catch (batchError) {
            console.error("An error occurred during a batch transaction:", batchError);
            console.error("The current batch was rolled back. Previously committed batches are saved.");
            process.exit(1); // Exit on first batch error
          }
        }
      }
    }

    console.log(`Seeding complete. Total orders generated: ${ordersCount}`);
  } catch (finalError) {
    console.error("An unhandled error occurred during the seeding process:", finalError);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();