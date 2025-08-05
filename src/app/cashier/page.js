import CashierClient from "@/components/cashier/CashierClient";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";


const Cashier = async () => {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const pendingOrders = await prisma.order.findMany({
    where: { businessId, status: "pending",  },
    include: {
      items: {
        include: {
          dish: true,
          addOns: true,
          modifierSelections: {
            include: {
              modifierOption: true,
              modifierGroup: true,
            },
          },
        },
      },
      table: true,
      user: true,
    },
    orderBy: { createdAt: "desc" },
  });
 
  return (
    <div>
      <CashierClient initialOrders={pendingOrders}/>
    </div>
  );
};

export default Cashier;
