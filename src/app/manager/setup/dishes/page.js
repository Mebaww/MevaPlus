import prisma from "@/lib/prisma";
import MenuClient from "@/components/owner/menu/dishes/MenuClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function AdminMenuPage() {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;
  
  const categories = await prisma.category.findMany({ 
    where: { 
      restaurantId,
      isDeleted: false // Filter out soft-deleted categories
    } 
  });
  
  const foods = await prisma.dish.findMany({
    where: { 
      restaurantId,
      isDeleted: false 
    },
    include: { category: true },
  });

  return (
    <div className="px-4">
      <MenuClient categories={categories} foods={foods} />
    </div>
  );
}
