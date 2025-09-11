"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { AddModifierGroupDialog } from "./Dialog/AddModifierDialog";
import { ModifierGroupCard } from "./card/ModifierGroupCard";
import { useRouter } from "next/navigation";

export function ModifierSection({ modifierGroups, dishes }) {
  const [search, setSearch] = useState("");
  const router = useRouter()

  const groupedModifiers = useMemo(() => {
    const groups = {};

    for (const group of modifierGroups) {
      const dishName = group.dish?.name || "for all dishes";
      if (!groups[dishName]) groups[dishName] = [];
      groups[dishName].push(group);
    }

    if (!search.trim()) return groups;

    const filtered = {};
    for (const [dish, items] of Object.entries(groups)) {
      const matches = items.filter((g) =>
        g.name.toLowerCase().includes(search.toLowerCase())
      );
      if (matches.length > 0) filtered[dish] = matches;
    }

    return filtered;
  }, [modifierGroups, search]);

  return (
    <div className="bg-card  rounded-2xl p-6 shadow-sm space-y-6 mt-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 sticky top-0 z-10 bg-card pb-2">
        <div>
          <h2 className="text-xl font-semibold text-card-foreground">Manage Modifier Groups</h2>
          <p className="text-sm text-muted-foreground">Grouped by dish</p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Input
            placeholder="Search modifier groups..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-background md:w-[250px]"
          />
          <AddModifierGroupDialog  dishes={dishes}>
            <Button className="bg-primary text-white hover:bg-primary/90 whitespace-nowrap">
              <PlusIcon className="w-4 h-4 mr-1" />
              Add Modifier Group
            </Button>
          </AddModifierGroupDialog>
        </div>
      </div>

      {/* Modifier Groups */}
      {Object.keys(groupedModifiers).length === 0 ? (
        <p className="text-sm text-muted-foreground text-center mt-10">No modifier groups found.</p>
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {Object.entries(groupedModifiers).map(([dishName, group]) => (
            <AccordionItem key={dishName} value={dishName}>
              <AccordionTrigger className="text-card-foreground text-base">
                <div className="flex justify-between w-full">
                  <span>{dishName}</span>
                  <span className="text-xs bg-accent text-muted-foreground px-2 py-0.5 rounded-full">
                    {group.length} group{group.length > 1 && "s"}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid gap-4 grid-cols-2 sm:grid-cols-2 xl:grid-cols-3">
                  {group.map((group) => (
                    <ModifierGroupCard key={group.id} group={group} dishes={dishes} onUpdated={()=>router.refresh}  onDeleted={()=>router.refresh()}/>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  );
}
