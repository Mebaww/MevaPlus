"use client";

import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export function AddModifierGroupDialog({ children }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-primary">Add Modifier Group</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Group Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button className="bg-primary text-white w-full hover:bg-primary/90" onClick={() => setOpen(false)}>
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
