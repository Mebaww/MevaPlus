import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";

export async function POST(req) {
  try {
    const body = await req.json();
    const { type, status, tableId, businessId, guests, total, items, userId } =
      body;

    const newOrder = await prisma.$transaction(async (tx)=>{
      const createdOrder = await tx.order.create({
      data: {
        type,
        status,
        guests,
        tableId,
        businessId,
        total,
        userId,
        items: {
          create: items.map((item) => ({
            dishId: item.dishId,
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            note: item.note || null,
            addOns: item.addOns || null,
          })),
        },
      },
      include: {
        items: true,
      },
    });
    if(type === "dine_in" && tableId){
      await tx.table.update({where: {id: tableId}, data: {status: "on-dine", orderId: createdOrder.id}})
    }
    return createdOrder;
  });


    return NextResponse.json({ success: true, order: newOrder });
  } catch (err) {
    console.error("Order create error", err);
    return NextResponse.json(
      { success: false, error: "Failed to create order" },
      { status: 500 }
    );
  }
}
