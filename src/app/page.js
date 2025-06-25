import MenuGrid from "@/components/Home/menu/MenuGrid";
import OngoingOrders from "@/components/Home/orders/onGoingOrders";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import Categories from "@/components/shared/categories";
import TopBar from "@/components/shared/topbar";
import { authOptions } from "@/lib/authOptions";
import { getServerSession } from "next-auth";
export default async function POSDashboard() {
   const session = await getServerSession(authOptions);    
   const orders = [
     {
      table: 3,
      items: ["Doro Wat", "Kitfo"],
      time: new Date(Date.now() - 3 * 60000),
      status: "In Progress"
    },
    {
      table: 1,
      items: ["Shiro"],
      time: new Date(Date.now() - 9 * 60000),
      status: "Pending"
    },
    {
      table: 5,
      items: ["Tibs", "Injera"],
      time: new Date(Date.now() - 12 * 60000),
      status: "Completed"
    },
  ]; 
  return (
    <ResponsiveLayout>
      <TopBar user={session?.user} />
      <OngoingOrders orders={orders} />
      <Categories />
      <MenuGrid />
    </ResponsiveLayout>
  );
}
