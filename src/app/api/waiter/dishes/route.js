import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  // ✅ Safe access to restaurantId
  const restaurantId = session?.user?.restaurantId;
  if (!restaurantId) {
    return new Response("Restaurant ID not found", { status: 400 });
  }

  try {
    const [allDishes, categories, orders] = await Promise.all([
      prisma.dish.findMany({
        where: { 
          restaurantId, 
          available: true, 
          isDeleted: false 
        },
        include: {
          category: {
            where: { isDeleted: false },
          },
          directAddOns: { 
            where: { 
              isDeleted: false,
              // ✅ Also filter add-ons by restaurant for security
              restaurantId 
            } 
          },
          ModifierGroup: {
            where: { 
              isDeleted: false,
              // ✅ Also filter modifier groups by restaurant
              restaurantId 
            },
            include: {
              options: {
                where: { 
                  isDeleted: false,
                  // ✅ Also ensure options belong to correct modifier group
                  modifierGroup: {
                    isDeleted: false,
                    restaurantId
                  }
                },
              },
            },
          },
        },
      }),

      prisma.category.findMany({
        where: { 
          restaurantId, 
          isDeleted: false 
        },
      }),

      prisma.order.findMany({
        where: {
          restaurantId,
          status: {
            notIn: ["completed", "cancelled", "on_dine"],
          },
        
          items: {
            some: {
              isVoided: false,
              dish: {
                isDeleted: false
              }
            }
          }
        },
        include: {
          items: {
            where: {
              isVoided: false, //  Filter out voided items
              dish: {
                isDeleted: false, //  Filter items with deleted dishes
                available: true   //  Filter items with unavailable dishes
              }
            },
            include: {
              dish: true,
              addOns: {
                where: {
                  addOn: {
                    isDeleted: false,
                    restaurantId // ✅ Security: ensure add-on belongs to this restaurant
                  },
                },
                include: {
                  addOn: true,
                },
              },
              modifierSelections: {
              where: {
                  modifierOption: {
                    isDeleted: false,
                    modifierGroup: {
                      isDeleted: false,
                      restaurantId
                    }
                  }
                },
                include: {
                  modifierOption: {
                    include: {
                      modifierGroup: true
                    }
                  }
                }
              }
            },
          },
          table: {
            where: { 
              isDeleted: false,
              restaurantId // ✅ Security: ensure table belongs to this restaurant
            },
            select: {
              name: true,
              status: true,
            },
          },
          user: {
            select: {
              name: true,
              role: true
            }
          }
        },
        orderBy: {
          createdAt: 'desc' // ✅ Better ordering for recent orders first
        }
      }),
    ]);

    return Response.json({ allDishes, categories, orders });
  } catch (error) {
    console.error("Error fetching menu data:", error);
    return Response.json(
      { 
        allDishes: [], 
        categories: [], 
        orders: [],
        error: "Failed to fetch data" 
      }, 
      { status: 500 }
    );
  }
}