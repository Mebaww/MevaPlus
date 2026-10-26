"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import AddFoodForm from "./AddFoodForm";
import type { Category } from "@/types/pos";

interface AddFoodDialogProps {
  categories: Category[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AddFoodDialog({
  categories,
  open,
  onOpenChange,
}: AddFoodDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className=" overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Food</DialogTitle>
          <DialogDescription>
            Fill in the details below to add a new menu item.
          </DialogDescription>
        </DialogHeader>
        <AddFoodForm
          onClose={() => onOpenChange(false)}
          categories={categories}
        />
      </DialogContent>
    </Dialog>
  );
}
