import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json({ success: false, error: "Missing Order ID" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { visitId: true, tableId: true },
  });

  if (!order?.visitId) {
    throw new Error("Visit not found for the given order.");
  }

  const { visitId, tableId } = order;

  await tx.order.updateMany({
    where: { visitId },
    data: { status: "completed" },
  });

  await tx.table.update({
    where: { id: tableId },
    data: {
      status: "available",
      orderId: null,
    },
  });

  await tx.visit.update({
    where: {id: visitId},
    data: {
        endedAt: new Date()
    }
  })

  return { visitId };
});

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Order complete error:", error);
    return NextResponse.json({ success: false, error: "Internal Server Error" }, { status: 500 });
  }
}
