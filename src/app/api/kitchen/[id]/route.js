// app/api/kitchen/[id]/route.js (Corrected PATCH method)
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function PATCH(request, { params }) {
  const { status } = await request.json();
  const orderId = parseInt(params.id);

  if (!["preparing", "ready"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  try {
    // ✅ Include nested data in the update response
    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        // ✅ Add this include block
        items: {
          include: {
            dish: true,
            modifierSelections: {
                include: {
                    modifierOption: true,
                }
            },
            addOns: true,
          },
        },
        table: true,
        user: {
            select: {
                name: true,
                phone: true,
                role: true
            }
        },
      },
    });

    return NextResponse.json(order);
  } catch (error) {
    console.error("Failed to update order status", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
