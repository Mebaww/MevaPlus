import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import CashierCard from "@/components/cashier/CashierCard";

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
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6 text-[#03513e]">Cashier Panel</h1>
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="pending">Pending Orders</TabsTrigger>
          <TabsTrigger value="Management">Management</TabsTrigger>
          <TabsTrigger value="Inventory">Inventory</TabsTrigger>
        </TabsList>
        <TabsContent value="pending">
          {pendingOrders.length === 0 ? (
            <p className="text-muted-foreground">No pending orders.</p>
          ) : (
            <CashierCard pendingOrders={pendingOrders} />
          )}
        </TabsContent>
        <TabsContent value="Management">
          <p className="text-muted-foreground">
           Management features will be available soon.
          </p>
        </TabsContent>
         <TabsContent value="Inventory">
          <p className="text-muted-foreground">
           Management features will be available soon.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Cashier;
