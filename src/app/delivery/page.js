import MenuGrid from '@/components/Home/menu/MenuGrid'
import ResponsiveLayout from '@/components/layouts/ResponsiveLayouts'
import Categories from '@/components/shared/categories'
import React from 'react'

const page = () => {
  return (
   <ResponsiveLayout>
    <Categories />
    <MenuGrid />
   </ResponsiveLayout>
  )
}

export default page