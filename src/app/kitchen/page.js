import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";

export default async function KitchenPage() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  // Fetch all three order statuses in parallel
  const [confirmedOrders, preparingOrders, readyOrders] = await Promise.all([
    prisma.order.findMany({
      where: { businessId, status: "confirmed" },
      include: {
        items: {
          include: {
            dish: true,
            modifierSelections: true,
            addOns: true,
          },
        },
        table: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.findMany({
      where: { businessId, status: "preparing" },
      include: {
        items: {
          include: {
            dish: true,
            modifierSelections: true,
            addOns: true,
          },
        },
        table: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.findMany({
      where: { businessId, status: "ready" },
      include: {
        items: {
          include: {
            dish: true,
            modifierSelections: true,
            addOns: true,
          },
        },
        table: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);


  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
      {/* Confirmed Orders */}
      <section>
        <Card>
          <CardHeader>
            <CardTitle>Confirmed Orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 max-h-[calc(100vh-150px)] overflow-y-auto">
            {(confirmedOrders || []).map((order) => (
              <KitchenOrderCard key={order.id} order={order} />
            ))}
            {confirmedOrders.length === 0 && (
              <p className="text-muted-foreground text-center">No confirmed orders.</p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Preparing Orders */}
      <section>
        <Card>
          <CardHeader>
            <CardTitle>Preparing Orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 max-h-[calc(100vh-150px)] overflow-y-auto">
            {(preparingOrders || []).map((order) => (
              <KitchenOrderCard key={order.id} order={order} />
            ))}
            {preparingOrders.length === 0 && (
              <p className="text-muted-foreground text-center">No preparing orders.</p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Ready Orders */}
      <section>
        <Card>
          <CardHeader>
            <CardTitle>Ready Orders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 max-h-[calc(100vh-150px)] overflow-y-auto">
            {(readyOrders || []).map((order) => (
              <KitchenOrderCard key={order.id} order={order} />
            ))}
            {readyOrders.length === 0 && (
              <p className="text-muted-foreground text-center">No ready orders.</p>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
