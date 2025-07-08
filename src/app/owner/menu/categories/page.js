
import React from "react";
import prisma from "@/lib/prisma";
import CategoriesClient from "@/components/owner/menu/categories/CategoriesClient";
const Category = async () => {

 const category = await prisma.category.findMany();
  
  return (
  <CategoriesClient  getCategories={category}/>
  );
};

export default Category;
