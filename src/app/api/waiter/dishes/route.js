import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";

export async function GET() {
  const context = await requireTenant(["cashier", "owner", "manager", "waiter"]);
  if (context.error) return context.error;

  const { restaurantId } = context;

  try {
    const [dishes, categories, orders] = await Promise.all([
     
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
          type: "dine_in" ,
          status: { notIn: ["completed", "cancelled", "served"] },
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

    return jsonSuccess({ allDishes, categories, orders });
  } catch (error) {
    console.error("Error fetching data:", error);
    return jsonError("Failed to fetch menu data", 500);
  }
}
