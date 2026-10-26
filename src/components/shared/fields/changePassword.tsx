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

export interface ChangePasswordFormData {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordDialogProps {
  /**
   * Handlers commonly `return toast.error(...)` for validation failures, so
   * the return value is intentionally ignored and may be anything.
   */
  onSubmit: (
    data: ChangePasswordFormData,
    closeDialog: () => void
  ) => unknown | Promise<unknown>;
  loading?: boolean;
}

export function ChangePasswordDialog({
  onSubmit,
  loading,
}: ChangePasswordDialogProps) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<ChangePasswordFormData>({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const handleChange = (field: keyof ChangePasswordFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(formData, () => {
      setFormData({ oldPassword: "", newPassword: "", confirmPassword: "" });
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="font-semibold">
          Change Password
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription>
            Enter your old password and choose a new one.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          {(["oldPassword", "newPassword", "confirmPassword"] as const).map(
            (field, idx) => (
              <div key={field} className="space-y-2">
                <Label htmlFor={field} className="text-foreground">
                  {["Old", "New", "Confirm New"][idx]} Password
                </Label>
                <Input
                  id={field}
                  type="password"
                  placeholder={`Enter ${["old", "new", "confirm new"][idx]} password`}
                  value={formData[field]}
                  onChange={(e) => handleChange(field, e.target.value)}
                />
              </div>
            )
          )}
          <DialogFooter>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
