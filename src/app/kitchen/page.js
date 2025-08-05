import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import KitchenClientPage from "@/components/kitchen/KitchenClient";

export default async function KitchenPage() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const initialOrders = await prisma.order.findMany({
    where: {
      businessId,
      status: { in: ["confirmed", "preparing", "ready"] },
    },
    include: {
      items: {
        include: {
          dish: true,
          modifierSelections: {
              include: {
              modifierOption: true,
              modifierGroup: true,
            },
          },
          addOns: true,
        },
      },
      table: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <KitchenClientPage initialOrders={initialOrders} businessId={businessId} />
  );
}
