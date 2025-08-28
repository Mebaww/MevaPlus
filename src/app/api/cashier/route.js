import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server"; // You need to import NextResponse

export async function GET(request) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  if (!session || session?.user.role !== "cashier" || session?.user.role !== "owner" || session?.user.role !== "manager") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const pendingOrders = await prisma.order.findMany({
      where: { businessId, status: "pending" },
      include: {
        items: {
          include: {
            dish: true,
            addOns: true,
            modifierSelections: {
              include: {
                modifierOption: true,
                modifierGroup: true,
              },
            },
          },
        },
        table: true,
        user: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(pendingOrders);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch pending orders" }, { status: 500 });
  }
}