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

  // Fetch categories, including their dishes
  const categories = await prisma.category.findMany({
    where: { restaurantId, isDeleted: false },
    select: {
      id: true,
      name: true,
      dishes: {
        where: {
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
          // You must explicitly list all other fields you want to include
          directAddOns: {
            where: { isDeleted: false },
            select: {
              id: true,
              name: true,
              price: true,
              dishId: true,
              restaurantId: true,
            },
          },
          ModifierGroup: {
            where: { isDeleted: false },
            select: {
              id: true,
              name: true,
              required: true,
              minSelect: true,
              maxSelect: true,
              options: {
                where: { isDeleted: false },
                select: {
                  id: true,
                  name: true,
                  price: true,
                  modifierGroupId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  // Fetch all dishes and select fields
  const allDishes = await prisma.dish.findMany({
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
      directAddOns: {
        where: { isDeleted: false },
        select: {
          id: true,
          name: true,
          price: true,
          dishId: true,
          restaurantId: true,
        },
      },
      ModifierGroup: {
        where: { isDeleted: false },
        select: {
          id: true,
          name: true,
          required: true,
          minSelect: true,
          maxSelect: true,
          options: {
            where: { isDeleted: false },
            select: {
              id: true,
              name: true,
              price: true,
              modifierGroupId: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ categories, allDishes });
}