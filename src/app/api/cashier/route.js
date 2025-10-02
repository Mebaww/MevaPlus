import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const restaurantId = session.user.restaurantId;

  try {
    // Ongoing visits: active or paid
    const ongoingVisits = await prisma.visit.findMany({
      where: { restaurantId, status: { in: ["active", "paid"] } },
      include: {
        orders: {
         where: {status: { in: ["ordered", "preparing", "served", "ready"] } },
          include: {
            items: {
              where: {isVoided: false}
            },
            user: { select: { name: true } },
          },
          orderBy: { id: "desc" },
        },
        table: true,
      },
      orderBy: { id: "desc" },
    });

    // Billing visits: billing
    const billingVisits = await prisma.visit.findMany({
      where: { restaurantId, status: "billing" },
      include: {
        orders: {
          where: {status: { in: ["ordered", "preparing", "served", "ready"] } },
          include: {
            items: {
              where: {isVoided: false, }
            },
            user: { select: { name: true } },
          },
          orderBy: { id: "desc" },
        },
        table: true,
      },
      orderBy: { id: "desc" },
    });

    return NextResponse.json({ ongoingVisits, billingVisits });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Failed to fetch visits" },
      { status: 500 }
    );
  }
}
