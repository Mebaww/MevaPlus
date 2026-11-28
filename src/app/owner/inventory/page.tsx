import Link from "next/link";
import { getServerSession, type AuthOptions } from "next-auth";
import { Boxes, ClipboardList, Ruler, TriangleAlert } from "lucide-react";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/authOptions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function InventoryOverviewPage() {
  const session = await getServerSession(authOptions as AuthOptions);
  const restaurantId = session?.user?.restaurantId;

  if (!restaurantId) {
    return (
      <div className="p-4 text-muted-foreground">
        Please log in to view inventory.
      </div>
    );
  }

  const [ingredients, lowStock, units, openPurchases] = await Promise.all([
    prisma.ingredient.count({ where: { restaurantId, isDeleted: false } }),
    prisma.ingredient.count({
      where: {
        restaurantId,
        isDeleted: false,
        stockStatus: { in: ["LOW_STOCK", "OUT_OF_STOCK"] },
      },
    }),
    prisma.unit.count({ where: { restaurantId, isDeleted: false } }),
    prisma.purchaseOrder.count({
      where: {
        restaurantId,
        isDeleted: false,
        status: { in: ["DRAFT", "ORDERED", "PARTIAL"] },
      },
    }),
  ]);

  const cards = [
    {
      title: "Ingredients",
      value: ingredients,
      href: "/owner/inventory/stocks",
      icon: Boxes,
    },
    {
      title: "Low / out of stock",
      value: lowStock,
      href: "/owner/inventory/stocks",
      icon: TriangleAlert,
    },
    {
      title: "Units",
      value: units,
      href: "/owner/inventory/units",
      icon: Ruler,
    },
    {
      title: "Open purchases",
      value: openPurchases,
      href: "/owner/inventory/purchases",
      icon: ClipboardList,
    },
  ];

  return (
    <main className="space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">Inventory</h1>
        <p className="text-muted-foreground">
          Track ingredients, units and purchase orders.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.title} href={card.href}>
              <Card className="h-full transition hover:border-primary/40">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.title}
                  </CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tabular-nums">
                    {card.value}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
