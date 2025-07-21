import Menu from '@/components/waiter/menu/Menu'
import ResponsiveLayout from '@/components/layouts/ResponsiveLayouts'

import prisma from '@/lib/prisma'
import React from 'react'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'

const DeliveryPage = async () => {
  const session = await getServerSession(authOptions)
  const businessId = session?.user.businessId
  const categories = await prisma.category.findMany({
    where: {businessId}
  })
  const getAllDishes = await prisma.dish.findMany({
    where: {businessId},
    include: {
      category: true,
      directAddOns: true,
      ModifierGroup: {
        include: {
          options: true, 
        },
      },
    },
  })
  return (
   <ResponsiveLayout>
    <Menu categories={categories} allDishes={getAllDishes} />
   </ResponsiveLayout>
  )
}

export default DeliveryPage