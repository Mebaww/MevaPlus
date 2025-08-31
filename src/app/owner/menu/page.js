import prisma from "@/lib/prisma";
import MenuClient from "@/components/owner/menu/dishes/MenuClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function MenuPage() {
  const session = await getServerSession(authOptions);
  const tenantId = session?.user.tenantId;
  const categories = await prisma.category.findMany({ where: { tenantId } });
  const foods = await prisma.dish.findMany({
    where: { tenantId },
    include: { category: true },
  });

  return (
    <div className="px-4">
      <MenuClient categories={categories} foods={foods} />
    </div>
  );
}
