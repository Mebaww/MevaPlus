import prisma from "@/lib/prisma";
import MenuClient from "@/components/owner/menu/dishes/MenuClient";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function MenuPage() {
  const session = await getServerSession(authOptions as AuthOptions);
  const restaurantId = session?.user?.restaurantId;

  if (!restaurantId) {
    return <div className="p-4 text-muted-foreground">Please log in to view menu.</div>;
  }

  const [categories, foods] = await Promise.all([
    prisma.category.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      orderBy: { id: "asc" },
    }),
    prisma.dish.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      include: { category: true },
      orderBy: { id: "asc" },
    }),
  ]);

  return (
    <div className="px-4">
      <MenuClient categories={categories} foods={foods} />
    </div>
  );
}
