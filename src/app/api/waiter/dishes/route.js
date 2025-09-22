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
    const [dishes, categories, orders, globalAddOns] = await Promise.all([
     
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
          category: {
            where: {restaurantId , isDeleted:false},
            select: {
              id: true,
              name: true,
            },
          },
          addOns: {
            where: { addOn: { isDeleted: false } },
            select: {
              addOn: {
                select: {
                  id: true,
                  name: true,
                  price: true,
                },
              },
            },
            orderBy: { sortOrder: "asc" },
          },
          modifierGroups: {
            where: { modifierGroup: { isDeleted: false } },
            select: {
              modifierGroup: {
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
            orderBy: { sortOrder: "asc" },
          },
        },
      }),
     
      prisma.category.findMany({
        where: { restaurantId, isDeleted: false },
        select: { id: true, name: true },
      }),
   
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
                      modifierGroup: { select: { id: true, name: true, isDeleted: false } },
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

    // Process the data to flatten the nested relations and combine global add-ons
    const allDishes = dishes.map((dish) => {
      const dishAddOns = dish.addOns.map((da) => da.addOn);
      const dishModifierGroups = dish.modifierGroups.map(
        (dmg) => dmg.modifierGroup
      );

      
      return {
        ...dish,
        addOns: dishAddOns,
        modifierGroups: dishModifierGroups,
      };
    });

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
