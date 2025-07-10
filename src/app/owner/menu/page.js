import prisma from "@/lib/prisma";
import MenuClient from "@/components/owner/menu/dishes/MenuClient";

export default async function MenuPage() {
  const categories = await prisma.category.findMany();
  const foods = await prisma.dish.findMany({
    include: { category: true },
  });

  return (
    <div className="px-4">
      
      <MenuClient categories={categories} foods={foods} />
    </div>
  );
}
