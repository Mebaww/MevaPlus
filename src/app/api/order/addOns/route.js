import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {

    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const body = await req.json();
    const { orderId, dishId, addOns } = body;

    if (!orderId || !dishId || !Array.isArray(addOns)) {
      return NextResponse.json(
        { success: false, error: "Missing fields" },
        { status: 400 }
      );
    }
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }
    const existingItem = order.items.find((item) => item.dishId === dishId);

    if (!existingItem) {
      return NextResponse.json(
        { success: false, error: "Dish not found in order" },
        { status: 400 }
      );
    }

    // Get add-on info from DB for snapshot
    const addOnIds = addOns.map((a) => a.addOnId);
    const fullAddOns = await prisma.addOn.findMany({
      where: { id: { in: addOnIds } },
    });

    const addOnsWithSnapshot = addOns.map((a) => {
      const found = fullAddOns.find((fa) => fa.id === a.addOnId);
      return {
        addOnId: a.addOnId,
        quantity: a.quantity ?? 1,
        name: found?.name ?? "Unknown",
        price: found?.price ?? 0,
      };
    });

    const addOnsTotal = addOnsWithSnapshot.reduce(
      (sum, a) => sum + (a.price || 0) * (a.quantity || 1),
      0
    );

    await prisma.$transaction(async (tx) => {
      await tx.orderItem.update({
        where: { id: existingItem.id },
        data: {
          addOnsTotal: addOnsTotal,
          totalPrice: existingItem.basePrice + addOnsTotal,
          addOns: {
            create: addOnsWithSnapshot.map((a) => ({
              addOnId: a.addOnId,
              quantity: a.quantity,
              name: a.name,
              price: a.price,
            })),
          },
        },
      });
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error("Add-on ordering error:", err);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}
