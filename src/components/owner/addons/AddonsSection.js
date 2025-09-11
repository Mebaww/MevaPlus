"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PlusIcon } from "lucide-react";
import { AddonCard } from "./card/AddOnCard";
import { AddonDialog } from "./Dialog/AddonDialog";
import { useRouter } from "next/navigation";

export function AddonSection({ addons, dishes }) {
  const [search, setSearch] = useState("");
  const router = useRouter()

  const groupedAddons = useMemo(() => {
    const groups = {};
    for (const addon of addons) {
      const dishName = addon.dish?.name || "For All Dishes";
      if (!groups[dishName]) groups[dishName] = [];
      groups[dishName].push(addon);
    }

    if (!search.trim()) return groups;

    const filtered = {};
    for (const [dish, items] of Object.entries(groups)) {
      const matches = items.filter((a) =>
        a.name.toLowerCase().includes(search.toLowerCase())
      );
      if (matches.length > 0) filtered[dish] = matches;
    }

    return filtered;
  }, [addons, search]);

  return (
    <div className="bg-card rounded-2xl p-6 shadow-sm space-y-6">
      {/* Top bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 sticky top-0 z-10 pb-2">
        <div className="flex flex-col">
          <h2 className="text-xl font-semibold text-foreground">Manage Add-ons</h2>
          <p className="text-sm text-muted-foreground">Grouped by dish</p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Input
            placeholder="Search addons..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-background md:w-[250px]"
          />
          <AddonDialog dishes={dishes}>
            <Button className="bg-primary text-white hover:bg-primary/90 whitespace-nowrap">
              <PlusIcon className="w-4 h-4 mr-1" />
              Add Add-on
            </Button>
          </AddonDialog>
        </div>
      </div>

      {/* Addon Groups */}
      {Object.keys(groupedAddons).length === 0 ? (
        <p className="text-sm text-muted-foreground text-center mt-10">No add-ons found.</p>
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {Object.entries(groupedAddons).map(([dishName, group]) => (
            <AccordionItem key={dishName} value={dishName}>
              <AccordionTrigger className="text-card-foreground text-base">
                <div className="flex justify-between w-full">
                  <span>{dishName}</span>
                  <span className="text-xs bg-accent text-muted-foreground text-center px-2 py-0.5 rounded-full">
                    {group.length} addon{group.length > 1 && "s"}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid gap-4 grid-cols-1 sm:grid-cols-3 xl:grid-cols-3">
                  {group.map((addon) => (
                    <AddonCard key={addon.id} addon={addon} dishName={dishName} dishes={dishes} onDelete={()=> router.refresh()} onUpdate={()=>router.refresh()} />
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
