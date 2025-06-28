import Menu from "@/components/Home/menu/Menu";
import OngoingOrders from "@/components/Home/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import TopBar from "@/components/shared/topbar";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation"; // Import redirect from Next.js

export default async function POSDashboard() {
  const session = await getServerSession(authOptions);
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
      include: {
        items: true,
       table: {
        select: {
          name: true,
          status: true,
          _count: true,
    
        }
       }

        
      }
    }
  )
 

  // const orders = [
  //   {
  //     table: 3,
  //     items: ["Doro Wat", "Kitfo"],
  //     time: new Date(Date.now() - 3 * 60000),
  //     status: "In Progress"
  //   },
  //   {
  //     table: 1,
  //     items: ["Shiro"],
  //     time: new Date(Date.now() - 9 * 60000),
  //     status: "Pending"
  //   },
  //   {
  //     table: 5,
  //     items: ["Tibs", "Injera"],
  //     time: new Date(Date.now() - 12 * 60000),
  //     status: "Completed"
  //   },
  // ];

  return (
    <ResponsiveLayout>
      {/* user will always be present here because of the redirect above */}
      <TopBar />
      <OngoingOrders orders={orders} />
   
      <Menu categories={categories} allDishes={getAllDishes} />
    </ResponsiveLayout>
  );
}