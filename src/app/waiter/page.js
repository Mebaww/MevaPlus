import Menu from "@/components/waiter/menu/Menu";
import OngoingOrders from "@/components/waiter/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import TopBar from "@/components/shared/topbar";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation"; // Import redirect from Next.js

export default async function POSDashboard() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId
  if (!session || !session.user) {
   redirect("/login")
  }
  const getAllDishes = await prisma.dish.findMany({
   
    include: {
     
      category: true,
      addOns: true,
    },
  });
  const categories = await prisma.category.findMany();
  const orders = await prisma.order.findMany(
    {
      where: {businessId,
        status: {
          notIn: ["completed", "cancelled", "on_dine"]
        }
       },
      include: {
        items: true,
       table: {
        select: {
          name: true,
          status: true,
        }
       }

        
      }
    }
  )
 

  return (
    <ResponsiveLayout>
      <TopBar />
      <OngoingOrders orders={orders} />
   
      <Menu categories={categories} allDishes={getAllDishes} />
    </ResponsiveLayout>
  );
}