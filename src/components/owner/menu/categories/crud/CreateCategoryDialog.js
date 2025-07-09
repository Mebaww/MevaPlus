"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import CreateCategoryForm from "./CreateCategoryForm";

export default function CreateCategoryDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create New Category</DialogTitle>
          <DialogDescription>
            Fill in the name below to create a new food category.
          </DialogDescription>
        </DialogHeader>
        <CreateCategoryForm onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
