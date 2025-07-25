import { startOfMonth, endOfMonth } from "date-fns";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
export async function GET(req) {

  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get("limit") ?? "6");
  const businessId = searchParams.get("businessId");

  const session = await getServerSession(authOptions);
  if (!session || session.user.businessId !== parseInt(businessId)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const now = new Date();
  const start = startOfMonth(now);
  const end = endOfMonth(now);

  const orderItems = await prisma.orderItem.findMany({
    where: {
      createdAt: { gte: start, lte: end },
      order: {
        businessId: parseInt(businessId),
        status: "completed",
      },
    },
    select: {
      dishId: true,
      dish: { select: { name: true } },
      quantity: true,
    },
  });

  const counts = {};
  for (const item of orderItems) {
    const key = item.dishId;
    if (!counts[key]) {
      counts[key] = { label: item.dish?.name ?? "Unknown", quantity: 0 };
    }
    counts[key].quantity += item.quantity;
  }

  const sorted = Object.values(counts)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, limit);

  return NextResponse.json(sorted);
}
