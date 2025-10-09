
import React from "react";
import prisma from "@/lib/prisma";
import CategoriesClient from "@/components/owner/menu/categories/CategoriesClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
const Category = async () => {
  const session =await getServerSession(authOptions)
 const category = await prisma.category.findMany(
  {
    where: {restaurantId: session?.user?.restaurantId, isDeleted: false}
  }
 );
  
  return (
  <CategoriesClient  getCategories={category}/>
  );
};

export default Category;
