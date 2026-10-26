"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import type {
  UpdateCategoryRequest,
  UpdateCategoryResponse,
} from "@/types/api-contracts";
import type { Category } from "@/types/pos";

interface EditCategoryDialogProps {
  category: Category;
}

export function EditCategoryDialog({ category }: EditCategoryDialogProps) {
  const [name, setName] = useState(category.name);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const handleUpdate = async () => {
    setLoading(true);
    try {
      await api.put<UpdateCategoryResponse, UpdateCategoryRequest>(
        `/api/admin/setup/categories/${category.id}`,
        { name }
      );
      toast.success("Category updated!");
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Update failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="space-y-4 bg-card">
        <DialogHeader>
          <DialogTitle>Edit Category</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <label>Name</label>
          <Input
            className="w-full border px-3 py-2 rounded-xl bg-card"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button onClick={handleUpdate} disabled={loading}>
          {loading ? "Updating..." : "Update"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
