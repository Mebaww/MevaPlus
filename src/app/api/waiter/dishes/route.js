import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const restaurantId = session?.user?.restaurantId;
  if (!restaurantId) {
    return NextResponse.json({ categories: [], allDishes: [], orders: [] });
  }

  try {
    const globalAddOns = await prisma.addOn.findMany({
      where: {
        restaurantId,
        isDeleted: false,
        dishId: null, // Fetch only global add-ons
      },
      select: {
        id: true,
        name: true,
        price: true,
      },
    });

    const [dishes, categories, orders] = await Promise.all([
      // Fetch all dishes and their specific add-ons
      prisma.dish.findMany({
        where: {
          restaurantId,
          available: true,
          isDeleted: false,
        },
        select: {
          id: true,
          name: true,
          description: true,
          image: true,
          price: true,
          isFasting: true,
          available: true,
          categoryId: true,
          restaurantId: true,
          directAddOns: {
            where: {
              isDeleted: false,
              restaurantId,
            },
            select: {
              id: true,
              name: true,
              price: true,
            },
          },
          ModifierGroup: {
            where: {
              isDeleted: false,
              restaurantId,
            },
            select: {
              id: true,
              name: true,
              required: true,
              minSelect: true,
              maxSelect: true,
              options: {
                where: { isDeleted: false },
                select: { id: true, name: true, price: true },
              },
            },
          },
        },
      }),
      // Fetch categories
      prisma.category.findMany({
        where: { restaurantId, isDeleted: false },
        select: { id: true, name: true },
      }),
      // Fetch orders
      prisma.order.findMany({
        where: {
          restaurantId,
          status: { notIn: ["completed", "cancelled", "on_dine"] },
          items: {
            some: {
              isVoided: false,
              dish: { isDeleted: false },
            },
          },
        },
        // Using select to omit 'isDeleted' and other unwanted fields
        select: {
          id: true,
          total: true,

          status: true,
          type: true,
          createdAt: true,

          tableId: true,
          userId: true,
          items: {
            where: { isVoided: false },
            select: {
              id: true,
              totalPrice: true,
              quantity: true,
              note: true,
              dish: {
                select: { id: true, name: true, price: true },
              },
              addOns: {
                where: { addOn: { isDeleted: false } },
                select: {
                  id: true,
                  addOn: { select: { id: true, name: true, price: true } },
                },
              },
              modifierSelections: {
                where: { modifierOption: { isDeleted: false } },
                select: {
                  id: true,
                  modifierOption: {
                    select: {
                      id: true,
                      name: true,
                      price: true,
                      modifierGroup: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
          table: {
            where: { isDeleted: false },
            select: { name: true, status: true },
          },
          user: {
            select: { name: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    // Combine dish-specific add-ons with global add-ons
    const allDishes = dishes.map((dish) => ({
      ...dish,
      directAddOns: [...dish.directAddOns, ...globalAddOns],
    }));

    return NextResponse.json({ allDishes, categories, orders });
  } catch (error) {
    console.error("Error fetching data:", error);
    return NextResponse.json(
      {
        allDishes: [],
        categories: [],
        orders: [],
        error: "Failed to fetch data",
      },
      { status: 500 }
    );
  }
}
