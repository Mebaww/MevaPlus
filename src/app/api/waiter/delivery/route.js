import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!restaurantId) {
    return NextResponse.json({ categories: [], allDishes: [] });
  }

  try {
    const [categories, allDishes] = await Promise.all([
      prisma.category.findMany({
        where: { restaurantId, isDeleted: false },
        select: {
          id: true,
          name: true,
          dishes: {
            where: { isDeleted: false },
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

              addOns: {
                where: { addOn: { isDeleted: false } },
                include: { addOn: true },
              },

              modifierGroups: {
                where: { modifierGroup: { isDeleted: false } },
                include: {
                  modifierGroup: {
                    include: { options: { where: { isDeleted: false } } },
                  },
                },
              },
            },
          },
        },
      }),

      prisma.dish.findMany({
        where: { restaurantId, available: true, isDeleted: false },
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
          addOns: {
            where: { addOn: { isDeleted: false } },
            include: { addOn: true },
          },
          modifierGroups: {
            where: { modifierGroup: { isDeleted: false } },
            include: {
              modifierGroup: {
                include: { options: { where: { isDeleted: false } } },
              },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({ categories, allDishes });
  } catch (error) {
    console.error("Error fetching menu data:", error);
    return NextResponse.json(
      { categories: [], allDishes: [], error: "Server error" },
      { status: 500 }
    );
  }
}
