"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import AddFoodForm from "./AddFoodForm";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function AddFoodDialog({ categories, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-full overflow-auto">
      <ScrollArea>
          <DialogHeader>
          <DialogTitle>Add New Food</DialogTitle>
          <DialogDescription>
            Fill in the details below to add a new menu item.
          </DialogDescription>
        </DialogHeader>
        <AddFoodForm onClose={() => onOpenChange(false)} categories={categories} />
      </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
