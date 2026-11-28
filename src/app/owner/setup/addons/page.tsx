import React from "react";
import prisma from "@/lib/prisma";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AddonSection } from "@/components/owner/addons/AddonsSection";
import { ModifierSection } from "@/components/owner/addons/ModifierSection";
import { SetupAddon, SetupModifierGroup } from "@/types/addons";
import type { InventoryIngredient, InventoryUnit } from "@/types/inventory";

const AddonPage = async () => {
  const session = await getServerSession(authOptions as AuthOptions);
  const user = session?.user;
  if (!user?.restaurantId) {
    return <div className="p-4 text-muted-foreground">Please log in to view add-ons.</div>;
  }

  const [addons, modifierGroups, dishes, ingredients, units] = await Promise.all([
    prisma.addOn.findMany({
      where: { restaurantId: user.restaurantId, isDeleted: false },
      include: {
        dishes: {
          where: {
            dish: { isDeleted: false },
          },
          include: {
            dish: {
              select: {
                id: true,
                name: true,
                category: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
        },
        AddOnRecipe: {
          where: { isDeleted: false },
          include: {
            ingredient: { include: { unit: true } },
            unit: true,
          },
        },
      },
      orderBy: { id: "asc" },
    }),
    prisma.modifierGroup.findMany({
      where: { restaurantId: user.restaurantId, isDeleted: false },
      include: {
        options: {
          where: {
            isDeleted: false,
          },
          include: {
            ModifierOptionRecipe: {
              where: { isDeleted: false },
              include: {
                ingredient: { include: { unit: true } },
                unit: true,
              },
            },
          },
        },
        dishes: {
          where: {
            dish: { isDeleted: false },
          },
          include: {
            dish: {
              select: {
                name: true,
              },
            },
          },
        },
      },
      orderBy: { id: "asc" },
    }),
    prisma.dish.findMany({
      where: { restaurantId: user.restaurantId, isDeleted: false },
      select: { id: true, name: true },
      orderBy: { id: "asc" },
    }),
    prisma.ingredient.findMany({
      where: { restaurantId: user.restaurantId, isDeleted: false },
      include: { unit: true },
      orderBy: { name: "asc" },
    }),
    prisma.unit.findMany({
      where: { restaurantId: user.restaurantId, isDeleted: false },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <main className="p-6 space-y-4">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">Add-ons & Modifiers</h1>
        <p className="text-muted-foreground">Manage optional extras and modifier groups.</p>
      </header>

      <Tabs defaultValue="addons" className="w-full">
        <TabsList className="border bg-card rounded-full w-full">
          <TabsTrigger value="addons" className="w-1/2 rounded-full">Add-ons</TabsTrigger>
          <TabsTrigger value="modifiers" className="w-1/2 rounded-full">Modifiers</TabsTrigger>
        </TabsList>

        <TabsContent value="addons">
          <AddonSection
            addons={addons as unknown as SetupAddon[]}
            dishes={dishes}
            ingredients={ingredients as unknown as InventoryIngredient[]}
            units={units as unknown as InventoryUnit[]}
          />
        </TabsContent>

        <TabsContent value="modifiers">
          <ModifierSection
            modifierGroups={modifierGroups as unknown as SetupModifierGroup[]}
            dishes={dishes}
            ingredients={ingredients as unknown as InventoryIngredient[]}
            units={units as unknown as InventoryUnit[]}
          />
        </TabsContent>
      </Tabs>
    </main>
  );
};

export default AddonPage;
