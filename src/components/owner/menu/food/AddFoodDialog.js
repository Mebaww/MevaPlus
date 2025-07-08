"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import AddFoodForm from "./AddFoodForm";

export default function AddFoodDialog({ categories, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-full max-w-full">
        <DialogHeader>
          <DialogTitle>Add New Food</DialogTitle>
          <DialogDescription>
            Fill in the details below to add a new menu item.
          </DialogDescription>
        </DialogHeader>
        <AddFoodForm onClose={() => onOpenChange(false)} categories={categories} />
      </DialogContent>
    </Dialog>
  );
}
