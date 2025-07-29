"use client";

import { Button } from "@/components/ui/button";
import { PlusIcon } from "lucide-react";
import { AddModifierGroupDialog } from "./Dialog/AddModifierDialog";
import { ModifierGroupCard } from "./card/AddModifierGroupCard";

export function ModifierSection({ modifierGroups }) {
  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-primary">Manage Modifier Groups</h2>
        <AddModifierGroupDialog>
          <Button className="bg-primary text-white hover:bg-primary/90">
            <PlusIcon className="w-4 h-4 mr-2" /> Add Modifier Group
          </Button>
        </AddModifierGroupDialog>
      </div>

      <div className="space-y-2">
        {modifierGroups.length === 0 ? (
          <p className="text-muted-foreground">No modifier groups yet. Add your first one.</p>
        ) : (
          modifierGroups.map((group) => (
            <ModifierGroupCard key={group.id} group={group} />
          ))
        )}
      </div>
    </div>
  );
}
