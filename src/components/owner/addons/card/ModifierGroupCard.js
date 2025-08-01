"use client";
import { useState } from "react";
import axios from "axios";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { AddModifierGroupDialog } from "../Dialog/AddModifierDialog";
import toast from "react-hot-toast";

export function ModifierGroupCard({ group, onDeleted, onUpdated, dishes }) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this modifier group?")) return;
    setLoading(true);
    try {
      
      await axios.delete(`/api/admin/menu/modifiers/${group.id}`);
      onDeleted?.(group.id);
      toast.success("Modifier group deleted successfully");
    } catch (err) {
      console.error("Delete failed", err);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Card className="shadow-md hover:shadow-lg transition-shadow bg-white">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base text-primary">{group?.dish?.name}</CardTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleDelete}
          disabled={loading}
          className="text-muted-foreground hover:bg-red-600 hover:text-white"
        >
          <Trash2 />
        </Button>
      </CardHeader>
      <CardContent className="space-y-1">
        <h2 className="text-base text-primary underline">{group?.name}</h2>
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
        <AddModifierGroupDialog existingGroup={group} onUpdated={onUpdated} dishes={dishes}>
           <Button>Edit Group</Button>
        </AddModifierGroupDialog>
      </CardFooter>
    </Card>
  );
}
