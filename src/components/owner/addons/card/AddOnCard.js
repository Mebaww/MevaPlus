
"use client";

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoreVertical } from "lucide-react";

export function AddonCard({ addon }) {
  return (
    <Card className="hover:shadow-lg transition-colors">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base text-primary">{addon.name}</CardTitle>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
          <MoreVertical className="w-4 h-4" />
        </Button>
      </CardHeader>
      <CardContent>
        <p className="text-sm">Price: <span className="text-foreground font-medium">{addon.price} ETB</span></p>
      </CardContent>
      <CardFooter className="flex justify-end">
        <Button size="sm" variant="outline" className="text-primary border-primary hover:bg-primary/10">
          Edit
        </Button>
      </CardFooter>
    </Card>
  );
}
