import React from "react";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AddonSection } from "@/components/owner/addons/AddonsSection";
import { ModifierSection } from "@/components/owner/addons/ModifierSection";

const AddonPage = async () => {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  const [addons, modifierGroups, ingredients, units] = await Promise.all([
    prisma.addOn.findMany({
      where: { restaurantId: user?.restaurantId, isDeleted: false},
      include: {
        dishes: {
          where: {
            dish: {isDeleted: false}
          },
          include: {
            dish: {
              select: {
                id: true,
                name: true,
                category: {
                  select: {
                    name: true
                  },
                }
              }
            }
          }
        },
        // Include the recipe data for add-ons
        AddOnRecipe: {
          include: {
            ingredient: {
              include: {
                unit: true
              }
            },
            unit: true
          }
        }
      }
    }),
    prisma.modifierGroup.findMany({
      where: { restaurantId: user?.restaurantId, isDeleted: false},
      include: { 
        options: {
          where: {
            isDeleted: false
          },
          // Include the recipe data for modifier options
          include: {
            ModifierOptionRecipe: {
              include: {
                ingredient: {
                  include: {
                    unit: true
                  }
                },
                unit: true
              }
            }
          }
        }, 
        dishes: {
          where: {
            dish: {  isDeleted: false}
          },
          include: {
            dish: {
              select: {
                name: true
              }
            }
          }
        } 
      },
    }),
    // Fetch ingredients
    prisma.ingredient.findMany({
      where: { 
        restaurantId: user?.restaurantId, 
        isDeleted: false 
      },
      include: {
        unit: true
      }
    }),
    // Fetch units
    prisma.unit.findMany({
      where: { 
        restaurantId: user?.restaurantId, 
        isDeleted: false 
      }
    })
  ]);

  const dishes = await prisma.dish.findMany({
    where: { restaurantId: user?.restaurantId, isDeleted: false },
    select: { id: true, name: true },
  });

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
            addons={addons} 
            dishes={dishes} 
            ingredients={ingredients}
            units={units}
          />
        </TabsContent>

        <TabsContent value="modifiers">
          <ModifierSection 
            modifierGroups={modifierGroups} 
            dishes={dishes}
            ingredients={ingredients}
            units={units}
          />
        </TabsContent>
      </Tabs>
    </main>
  );
};

export default AddonPage;