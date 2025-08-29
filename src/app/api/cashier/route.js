import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server"; // You need to import NextResponse

export async function GET(request) {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;
 const allowedRoles = ["cashier", "owner", "manager", "waiter"];
 
  if (!session) {
  return new Response("Unauthorized", { status: 403 });
}
if (!allowedRoles.includes(session?.user?.role)) {
  return new Response("Unauthorized", { status: 403 });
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
        user : {
          select: {
           id: true,
           name: true,
           phone: true,
           role: true
          }
        }
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(pendingOrders);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch pending orders" }, { status: 500 });
  }
}