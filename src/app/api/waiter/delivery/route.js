import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;
  if (!session || (session?.user.role !== "waiter" && session?.user.role !== "owner" && session?.user.role !== "cashier" && session?.user.role !== "manager")) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!businessId) {
    return NextResponse.json({ categories: [], allDishes: [] });
  }

  const categories = await prisma.category.findMany({
    where: { businessId },
  });

  const allDishes = await prisma.dish.findMany({
    where: { businessId, available: true },
    include: {
      category: true,
      directAddOns: true,
      ModifierGroup: {
        include: {
          options: true,
        },
      },
    },
  });

  return NextResponse.json({ categories, allDishes });
}
