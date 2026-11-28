"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { PlusIcon, InfoIcon, SlidersHorizontal, SearchX } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { AddModifierGroupDialog } from "./Dialog/AddModifierDialog";
import { ModifierGroupCard } from "./card/ModifierGroupCard";
import { useRouter } from "next/navigation";
import { SetupModifierGroup } from "@/types/addons";
import type { InventoryIngredient, InventoryUnit } from "@/types/inventory";

interface ModifierSectionProps {
  modifierGroups: SetupModifierGroup[];
  dishes?: Array<{ id: number; name: string }>;
  ingredients?: InventoryIngredient[];
  units?: InventoryUnit[];
}

export function ModifierSection({
  modifierGroups,
  dishes = [],
  ingredients = [],
  units = [],
}: ModifierSectionProps) {
  const [search, setSearch] = useState("");
  const router = useRouter();

  const filteredModifierGroups = useMemo(() => {
    if (!search.trim()) {
      return modifierGroups;
    }
    const lowercasedSearch = search.toLowerCase();
    return modifierGroups.filter((group) =>
      group.name.toLowerCase().includes(lowercasedSearch) ||
      group.dishes.some((d) => d.dish?.name.toLowerCase().includes(lowercasedSearch))
    );
  }, [modifierGroups, search]);

  return (
    <div className="bg-card rounded-2xl p-6 shadow-sm space-y-6 mt-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 sticky top-0 z-10 bg-card pb-2">
        <div>
          <h2 className="text-xl font-semibold text-card-foreground">Manage Modifier Groups</h2>
          <p className="text-sm text-muted-foreground">Viewed by group</p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Input
            placeholder="Search groups or dishes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-background md:w-[250px]"
          />
          <AddModifierGroupDialog dishes={dishes} ingredients={ingredients} units={units}>
            <Button className="bg-primary text-white hover:bg-primary/90 whitespace-nowrap">
              <PlusIcon className="w-4 h-4 mr-1" />
              Add Modifier Group
            </Button>
          </AddModifierGroupDialog>
        </div>
      </div>
      
      <hr className="my-4" />

      {/* Modifier Groups */}
      {modifierGroups.length === 0 ? (
        <SetupEmptyState
          icon={SlidersHorizontal}
          title="No modifier groups yet"
          description="Modifier groups let guests customise a dish — for example size, spice level, or how it is cooked. They keep choices organised and priced correctly."
          hint={
            dishes.length === 0
              ? "You need at least one dish before a modifier group can be attached to it."
              : "Create a group, then choose which dishes it applies to."
          }
          action={
            dishes.length === 0 ? (
              <Button asChild variant="outline">
                <Link href="/owner/setup">Add a dish first</Link>
              </Button>
            ) : (
              <AddModifierGroupDialog dishes={dishes}>
                <Button className="bg-primary text-white hover:bg-primary/90">
                  <PlusIcon className="w-4 h-4 mr-1" />
                  Add Modifier Group
                </Button>
              </AddModifierGroupDialog>
            )
          }
        />
      ) : filteredModifierGroups.length === 0 ? (
        <SetupEmptyState
          icon={SearchX}
          title="No modifier groups match"
          description="Try a different search term or clear the search to see all groups."
        />
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {filteredModifierGroups.map((group) => (
            <AccordionItem key={group.id} value={String(group.id)}>
              <AccordionTrigger className="text-card-foreground text-base">
                <div className="flex flex-col sm:flex-row sm:items-center w-full justify-between pr-8 sm:pr-0">
                  <div className="font-semibold text-lg flex items-center">
                    <span>{group.name}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 sm:mt-0">
                    {group.dishes.length > 0 ? (
                      <>
                        <span className="font-medium">Applies to:</span>{" "}
                        {group.dishes
                          .map((d) => d.dish?.name)
                          .filter(Boolean)
                          .join(", ")}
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
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
                  <ModifierGroupCard
                    group={group}
                    dishes={dishes}
                    ingredients={ingredients}
                    units={units}
                    onUpdated={() => router.refresh()}
                    onDeleted={() => router.refresh()}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  );
}
