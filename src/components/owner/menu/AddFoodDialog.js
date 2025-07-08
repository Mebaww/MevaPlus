"use client";

import { useState } from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import AddFoodForm from "./AddFoodForm";

export default function AddFoodDialog({category}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Add Food</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add New Food</DialogTitle>
          <DialogDescription>
            Fill in the details below to add a new menu item.
          </DialogDescription>
        </DialogHeader>

        <AddFoodForm onClose={() => setOpen(false)} categories={category} />
      </DialogContent>
    </Dialog>
  );
}
