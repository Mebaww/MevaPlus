import prisma from "@/lib/prisma";
import CategoriesClient from "@/components/owner/menu/categories/CategoriesClient";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";

const CategoriesPage = async () => {
  const session = await getServerSession(authOptions as AuthOptions);
  const restaurantId = session?.user?.restaurantId;

  if (!restaurantId) {
    return <div className="p-4 text-muted-foreground">Please log in to view categories.</div>;
  }

  const categories = await prisma.category.findMany({
    where: { restaurantId, isDeleted: false },
    orderBy: { id: "asc" },
  });

  return <CategoriesClient getCategories={categories} />;
};

export default CategoriesPage;
