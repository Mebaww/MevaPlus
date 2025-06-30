import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function POST(req) {
  try {
    const body = await req.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Missing OrderID" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx)=>{

        const cancelledOrder = await tx.order.update({
            where: {id: orderId},
            data: {status: "cancelled"}
        })

        await tx.table.updateMany({
            where: {orderId},
            data: {
                status: "available",
                orderId: null
            }
        })
        return cancelledOrder
    })

   return Response.json({success: true, order: result})
  } catch (err) {
    console.error(err)
    return Response.json({success: false, error: err}, {status: 500})
  }
}
