"use client";

import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoreVertical, Trash2 } from "lucide-react";
import { AddonDialog } from "../Dialog/AddonDialog";
import { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";

export function AddonCard({ addon, dishName, dishes }) {
  const [loading, setLoading] = useState(false);
  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this addon?")) return;
    setLoading(true);
    try {
      await axios.delete(`/api/admin/menu/addons/${addon.id}`);
      toast.success("Addon deleted successfully");
    } catch (err) {
      console.error("Delete failed", err);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Card className="w-full p-3 rounded-xl bg-white dark:bg-muted/20 hover:shadow-md transition-shadow flex flex-col justify-between">
      <CardHeader className="p-0 mb-2 flex items-start justify-between">
        <div>
          <CardTitle className="text-sm text-primary">{addon.name}</CardTitle>
          {dishName && (
            <p className="text-xs text-muted-foreground mt-0.5">For: {dishName}</p>
          )}
        </div>
        <Button onClick={handleDelete} variant="destructive" size="icon" className="text-muted-foreground w-6 h-6">
         <Trash2 className="h-4 w-4  text-white"/>
        </Button>
      </CardHeader>
      <CardContent className="p-0 flex justify-between text-sm text-muted-foreground mb-2">
        <span>Price</span>
        <span className="font-semibold text-foreground">{addon.price} ETB</span>
      </CardContent>
      <CardFooter className="p-0 mt-auto">
       <AddonDialog addon={addon} dishes={dishes}>
         <Button

         variant="outline">Edit</Button>
       </AddonDialog>
      </CardFooter>
    </Card>
  );
}
