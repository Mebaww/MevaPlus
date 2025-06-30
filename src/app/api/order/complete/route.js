import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req) {
    
    try{

        const body = await req.json()
        const {orderId} = body;

        if(!orderId){
            return NextResponse.json({success: false, error: "Missing OrderID"}, {status: 400})

        }

        const result = await prisma.$transaction(async (tx)=>{
            const updatedOrder = await tx.order.update({
                where: {id: orderId},
                data: {status: "completed"}
            })


            await tx.table.updateMany({
                where: {orderId: orderId},
                data: {
                    status: "available",
                    orderId: null
                }
            })
            return updatedOrder

        })
        return NextResponse.json({success: true, order: result})
    } catch(error){
       console.error(error)
        return NextResponse.json({success: false, error: "Internal Server Error"})
    }
}