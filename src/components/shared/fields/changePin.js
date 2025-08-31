"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ChangePinDialog({ onSubmit, loading }) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    oldPin: "",
    newPin: "",
  });

  const handleChange = (field, value) => {
    // Allow only numeric input
    if (/^\d*$/.test(value)) {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData, () => {
      setFormData({ oldPin: "", newPin: "" });
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Change PIN
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Change PIN Code</DialogTitle>
          <DialogDescription>
            Enter your old PIN and a new 4–6 digit PIN.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {["oldPin", "newPin"].map((field, idx) => (
            <div key={field} className="space-y-1">
              <Label htmlFor={field} className="text-foreground">
                {["Old", "New"][idx]} PIN
              </Label>
              <Input
                id={field}
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder={`Enter ${["old", "new"][idx]} PIN`}
                value={formData[field]}
                onChange={(e) => handleChange(field, e.target.value)}
                className="text-center text-xl font-mono tracking-widest"
              />
            </div>
          ))}
          <DialogFooter>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Saving..." : "Save PIN"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
