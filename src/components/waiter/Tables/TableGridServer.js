import prisma from "@/lib/prisma";
import TableGridClient from "./TableGridClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function TableGrid() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;
  console.log(`Fetching tables for businessId: ${businessId}`);
  try {
    const tables = await prisma.table.findMany({
      where: { businessId: businessId },
      orderBy: { id: "asc" },
      select: {
        id: true,
        name: true,
        seats: true,
        shape: true,
        status: true,
        orderId: true,
        orders: {
          where: {
            status: "on_dine", // Filter for orders that are 'on_dine'
          },
          take: 1, // Get only the first 'on_dine' order if multiple exist
          select: {
            id: true,
            total: true, 
            items: {
              // Select items within this order
              take: 1, // Get only the first item in the order
              select: {
                id: true, 
                dishId: true,
                name: true, 
                quantity: true,
                price: true, 
                note: true,
                addOns: true,
                dish: {
                  // Select the full Dish object related to this OrderItem
                  select: {
                    id: true,
                    name: true,
                    description: true,
                    image: true,
                    price: true, // Original price of the dish
                    isFasting: true,
                    addOns: true,
                    
                  },
                },
              },
            },
          },
        },
      },
    });
    
    // --- START CONSOLE LOGGING DISH DATA ---
    console.log("\n--- Server-side Tables Data (filtered for relevant parts) ---");
    tables.forEach((table) => {
      console.log(`Table ID: ${table.id}, Name: ${table.name}, Status: ${table.status}`);
      if (table.status === "on_dine" && table.orders && table.orders.length > 0) {
        const firstOrder = table.orders[0];
        console.log(`  Order ID (on_dine): ${firstOrder.id}, Total: ${firstOrder.total}`);
        if (firstOrder.items && firstOrder.items.length > 0) {
          const firstItem = firstOrder.items[0];
          console.log(`    OrderItem ID: ${firstItem.id}, Dish ID: ${firstItem.dishId}, Quantity: ${firstItem.quantity}`);
          if (firstItem.dish) {
            console.log(`      *** Fetched Dish Data: ***`);
            console.log(`        Dish Name: ${firstItem.dish.name}`);
            console.log(`        Dish Price: ${firstItem.dish.price}`);
            console.log(`        Dish AddOns (from Dish model):`, firstItem.dish.addOns);
            // You can log more dish properties if needed
          } else {
            console.log(`      !!! WARNING: Dish data is NULL for OrderItem ID ${firstItem.id}.`);
          }
        } else {
          console.log("    No items found for this 'on_dine' order.");
        }
      } else if (table.status === "on_dine") {
        console.log("  Table is 'on_dine' but no matching orders found (or orders array is empty).");
      }
    });
    console.log("--- End Server-side Tables Data ---");
    // --- END CONSOLE LOGGING DISH DATA ---

    return <TableGridClient tables={tables} />;
  } catch (error) {
    console.error("Error fetching tables data:", error);
    // Return an empty array or handle the error gracefully on the client side
    return <TableGridClient tables={[]} />;
  }
}