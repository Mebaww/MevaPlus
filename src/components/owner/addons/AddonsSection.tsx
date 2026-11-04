"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PlusIcon, InfoIcon, Puzzle, SearchX } from "lucide-react";
import Link from "next/link";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { AddonDialog } from "./Dialog/AddonDialog";
import { useRouter } from "next/navigation";
import { AddonCard } from "./card/AddOnCard";
import type { SetupAddon } from "@/types/addons";
import type { InventoryIngredient, InventoryUnit } from "@/types/inventory";

interface AddonSectionProps {
  addons: SetupAddon[];
  dishes?: Array<{ id: number; name: string }>;
  ingredients?: InventoryIngredient[];
  units?: InventoryUnit[];
}

export function AddonSection({
  addons,
  dishes = [],
  ingredients = [],
  units = [],
}: AddonSectionProps) {
  const [search, setSearch] = useState("");
  const router = useRouter();

  const filteredAddons = useMemo(() => {
    if (!search.trim()) {
      return addons;
    }
    const lowercasedSearch = search.toLowerCase();
    return addons.filter(
      (addon) =>
        addon.name.toLowerCase().includes(lowercasedSearch) ||
        addon.dishes.some((d) => d.dish.name.toLowerCase().includes(lowercasedSearch))
    );
  }, [addons, search]);

  return (
    <div className="bg-card rounded-2xl p-6 shadow-sm space-y-6">
      {/* Top bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 sticky top-0 z-10 pb-2">
        <div className="flex flex-col">
          <h2 className="text-xl font-semibold text-foreground">Manage Add-ons</h2>
          <p className="text-sm text-muted-foreground">Grouped by add-on</p>
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <Input
            placeholder="Search addons or dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-background md:w-[250px]"
          />
          <AddonDialog dishes={dishes} ingredients={ingredients} units={units}>
            <Button className="bg-primary text-white hover:bg-primary/90 whitespace-nowrap">
              <PlusIcon className="w-4 h-4 mr-1" />
              Add Add-on
            </Button>
          </AddonDialog>
        </div>
      </div>

      <hr className="my-4" />

      {/* Addon Items */}
      {addons.length === 0 ? (
        <SetupEmptyState
          icon={Puzzle}
          title="No add-ons yet"
          description="Add-ons are optional extras guests can pay for, like extra cheese, a drink, or a side. They increase order value without creating a whole new dish."
          hint={
            dishes.length === 0
              ? "You need at least one dish before an add-on can be attached to it."
              : "Create an add-on and choose which dishes it can be added to."
          }
          action={
            dishes.length === 0 ? (
              <Button asChild variant="outline">
                <Link href="/owner/setup">Add a dish first</Link>
              </Button>
            ) : (
              <AddonDialog dishes={dishes}>
                <Button className="bg-primary text-white hover:bg-primary/90">
                  <PlusIcon className="w-4 h-4 mr-1" />
                  Add Add-on
                </Button>
              </AddonDialog>
            )
          }
        />
      ) : filteredAddons.length === 0 ? (
        <SetupEmptyState
          icon={SearchX}
          title="No add-ons match"
          description="Try a different search term or clear the search to see all add-ons."
        />
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {filteredAddons.map((addon) => (
            <AccordionItem key={addon.id} value={String(addon.id)}>
              <AccordionTrigger className="text-card-foreground text-base">
                <div className="flex flex-col sm:flex-row sm:items-center w-full justify-between pr-8 sm:pr-0">
                  <div className="font-semibold text-lg flex items-center">
                    <span>{addon.name}</span>
                    <span className="text-xs font-normal text-muted-foreground ml-2">
                      ({Number(addon.price).toFixed(2)} Birr)
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 sm:mt-0">
                    {addon.dishes.length > 0 ? (
                      <>
                        <span className="font-medium">Applies to:</span>{" "}
                        {addon.dishes.map((d) => d.dish.name).join(", ")}
                      </>
                    ) : (
                      <span className="text-yellow-600 dark:text-yellow-400 font-medium">
                        <InfoIcon className="inline-block w-3 h-3 mr-1" /> No dishes associated
                      </span>
                    )}
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <AddonCard
                  addon={addon}
                  dishes={dishes}
                  onDelete={() => router.refresh()}
                  onUpdate={() => router.refresh()}
                  ingredients={ingredients}
                  units={units}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  );
}
