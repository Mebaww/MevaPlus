"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MoreVertical, Trash2, Edit2 } from "lucide-react";
import { AddonDialog } from "../Dialog/AddonDialog";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { toast } from "react-hot-toast";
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
import { SetupAddon } from "@/types/addons";
import type { DeleteAddOnResponse } from "@/types/api-contracts";
import type { InventoryIngredient, InventoryUnit } from "@/types/inventory";

interface AddonCardProps {
  addon: SetupAddon;
  dishName?: string;
  dishes?: Array<{ id: number; name: string }>;
  ingredients?: InventoryIngredient[];
  units?: InventoryUnit[];
  onUpdate?: () => void;
  onDelete?: () => void;
}

export function AddonCard({
  addon,
  dishName,
  dishes,
  ingredients = [],
  units = [],
  onUpdate,
  onDelete,
}: AddonCardProps) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      await api.delete<DeleteAddOnResponse>(`/api/admin/setup/addons/${addon.id}`);
      onDelete?.();
    } catch (err) {
      console.error("Delete failed", err);
      toast.error("Failed to delete addon");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full p-3 rounded-xl bg-card hover:shadow-md transition-shadow flex flex-col justify-between">
      <CardHeader className="p-0 mb-2 flex items-start justify-between">
        <div>
          <CardTitle className="text-sm text-popover-foreground">{addon.name}</CardTitle>
          {dishName && (
            <p className="text-xs text-muted-foreground mt-0.5">For: {dishName}</p>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="w-6 h-6">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <AddonDialog
                ingredients={ingredients}
                units={units}
                asChild
                addon={addon}
                dishes={dishes}
                onUpdate={onUpdate}
              >
                <div className="flex items-center cursor-pointer w-full">
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit Group
                </div>
              </AddonDialog>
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
                  <AlertDialogTitle>Delete Addon</AlertDialogTitle>
                  <AlertDialogDescription>
                    <Alert variant="destructive">
                      <Trash2 className="text-lg" />
                      <AlertTitle>Delete addon</AlertTitle>
                      <AlertDescription>
                        Are you sure you want to delete this addon? This action cannot be undone.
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
      <CardContent className="p-0 flex justify-between text-sm text-muted-foreground mb-2">
        <span>Price</span>
        <span className="font-semibold text-foreground">{addon.price} ETB</span>
      </CardContent>
    </Card>
  );
}
