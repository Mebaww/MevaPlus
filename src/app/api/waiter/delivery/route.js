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

  const categories = await prisma.category.findMany({
    where: { restaurantId, isDeleted: false },
  });

  const allDishes = await prisma.dish.findMany({
    where: { restaurantId, available: true, isDeleted: false },
    include: {
      directAddOns: {
        where: { isDeleted: false, restaurantId },
      },
      ModifierGroup: {
        where: { isDeleted: false },
        include: {
          options: {
            where: {
              isDeleted: false,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ categories, allDishes });
}
