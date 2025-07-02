import Menu from '@/components/waiter/menu/Menu'
import ResponsiveLayout from '@/components/layouts/ResponsiveLayouts'

import prisma from '@/lib/prisma'
import React from 'react'

const DeliveryPage = async () => {
  const categories = await prisma.category.findMany()
  const getAllDishes = await prisma.dish.findMany({
    include: {
      category: true,
      addOns: true,
    },
  })
  return (
   <ResponsiveLayout>
    <Menu categories={categories} allDishes={getAllDishes} />
   </ResponsiveLayout>
  )
}

export default DeliveryPage