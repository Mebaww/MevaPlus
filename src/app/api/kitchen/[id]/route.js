import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'
import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await getServerSession(authOptions)
  const role = session?.user?.role
  const businessId = 1

  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: "preparing",
    },
    include: {
      items: {
        include: {
          dish: true,
          modifierSelections: true,
          addOns: true,
        },
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
  })

  return NextResponse.json({ orders })
}

export async function PATCH(request, { params }) {
  // const session = await getServerSession(authOptions)
  // const role = session?.user?.role

  // if (role !== 'kitchen') {
  //   return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
  // }

  const { status } = await request.json()
  const orderId =  parseInt(params.id)

  if (!['preparing', 'ready'].includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
  }

  const order = await prisma.order.update({
    where: {
      id: orderId,
    },
    data: {
      status,
    },
  })

  return NextResponse.json(order)
}