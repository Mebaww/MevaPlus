import prisma from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function POST(req) {
  try {
    const body = await req.json()
    const { orderId, dishId, addOns } = body

    if (!orderId || !dishId || !Array.isArray(addOns)) {
      return NextResponse.json({ success: false, error: "Missing fields" }, { status: 400 })
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true }
    })

    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 })
    }

    const existingItem = order.items.find(item => item.dishId === dishId)

    if (!existingItem) {
      return NextResponse.json({ success: false, error: "Dish not found in order" }, { status: 400 })
    }

    const addOnsTotal = (addOns || []).reduce(
      (sum, addOn) => sum + (addOn.price || 0) * (addOn.quantity || 0),
      0
    )

    await prisma.orderItem.create({
      data: {
        orderId: order.id,
        dishId,
        name: existingItem.name,
        quantity: 0,  // or 1 if you prefer
        price: addOnsTotal,
        addOns
      }
    })

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: "server error" }, { status: 500 })
  }
}
