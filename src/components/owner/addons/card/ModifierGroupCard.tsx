"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, MoreVertical, Edit2 } from "lucide-react";
import { AddModifierGroupDialog } from "../Dialog/AddModifierDialog";
import toast from "react-hot-toast";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useRouter } from "next/navigation";
import { SetupModifierGroup } from "@/types/addons";
import type { DeleteModifierGroupResponse } from "@/types/api-contracts";
import type { InventoryIngredient, InventoryUnit } from "@/types/inventory";

interface ModifierGroupCardProps {
  group: SetupModifierGroup;
  dishes?: Array<{ id: number; name: string }>;
  ingredients?: InventoryIngredient[];
  units?: InventoryUnit[];
  onDeleted?: (id: number) => void;
  onUpdated?: () => void;
}

export function ModifierGroupCard({
  group,
  onDeleted,
  onUpdated,
  dishes,
  ingredients = [],
  units = [],
}: ModifierGroupCardProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    setLoading(true);
    try {
      await api.delete<DeleteModifierGroupResponse>(`/api/admin/setup/modifiers/${group.id}`);
      onDeleted?.(group.id);
    } catch (err) {
      console.error("Delete failed", err);
      toast.error("Failed to delete modifier group");
    } finally {
      setLoading(false);
    }
  };

  const dishNames = group.dishes?.map((d) => d.dish?.name).filter(Boolean).join(", ");

  return (
    <Card className="shadow-md hover:shadow-lg transition-shadow bg-card">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base text-popover-foreground">
          {dishNames || group.name}
        </CardTitle>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="w-6 h-6">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <AddModifierGroupDialog
                asChild
                existingGroup={group}
                ingredients={ingredients}
                units={units}
                onUpdated={onUpdated}
                dishes={dishes}
                onsubmit={() => router.refresh()}
              >
                <div className="flex items-center cursor-pointer w-full">
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit Group
                </div>
              </AddModifierGroupDialog>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <DropdownMenuItem
                  onSelect={(e) => e.preventDefault()}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Modifier Group</AlertDialogTitle>
                  <AlertDialogDescription>
                    <Alert variant="destructive">
                      <Trash2 className="text-lg" />
                      <AlertTitle>Delete modifier group</AlertTitle>
                      <AlertDescription>
                        Are you sure you want to delete this modifier group? This action cannot be undone.
                      </AlertDescription>
                    </Alert>
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDelete}
                    disabled={loading}
                    variant={"destructive"}
                  >
                    {loading ? "Deleting..." : "Delete"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="space-y-1">
        <h2 className="text-base text-card-foreground underline">{group?.name}</h2>
        {group.options.length === 0 ? (
          <p className="text-sm text-muted-foreground">No options</p>
        ) : (
          group.options.map((opt) => (
            <div key={opt.id} className="text-sm flex text-muted-foreground justify-between">
              <span>{opt.name}</span>
              <span>{opt.price} ETB</span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
