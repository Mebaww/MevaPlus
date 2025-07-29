"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusIcon } from "lucide-react";
import { AddonCard } from "./card/AddOnCard";
import { AddAddonDialog } from "./Dialog/AddAddonDialog";

export function AddonSection({ addons }) {
  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-primary">Manage Add-ons</h2>
        <AddAddonDialog>
          <Button className="bg-primary text-white hover:bg-primary/90">
            <PlusIcon className="w-4 h-4 mr-2" /> Add Add-on
          </Button>
        </AddAddonDialog>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {addons.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No Add-ons</CardTitle>
            </CardHeader>
            <CardContent>Add your first add-on to get started.</CardContent>
          </Card>
        ) : (
          addons.map((addon) => <AddonCard key={addon.id} addon={addon} />)
        )}
      </div>
    </div>
  );
}
