// app/dashboard/addons-modifiers/components/ModifierGroupCard.tsx
"use client";

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoreVertical } from "lucide-react";

export function ModifierGroupCard({ group }) {
  return (
    <Card className="shadow-md hover:shadow-lg transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base text-primary">{group.name}</CardTitle>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
          <MoreVertical className="w-4 h-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-1">
        {group.options.length === 0 ? (
          <p className="text-sm text-muted-foreground">No options</p>
        ) : (
          group.options.map((opt) => (
            <div key={opt.id} className="text-sm flex justify-between">
              <span>{opt.name}</span>
              <span>{opt.price} ETB</span>
            </div>
          ))
        )}
      </CardContent>
      <CardFooter className="flex justify-end">
        <Button size="sm" variant="outline" className="text-primary border-primary hover:bg-primary/10">
          Edit Group
        </Button>
      </CardFooter>
    </Card>
  );
}
