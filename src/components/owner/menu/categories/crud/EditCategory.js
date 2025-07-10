"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";

export function EditCategoryDialog({ category, onUpdate }) {
  const [name, setName] = useState(category.name || "");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false); // control dialog open state
  const router = useRouter()
  const handleUpdate = async () => {
    setLoading(true);
    try {
      await axios.put(`/api/admin/menu/categories/${category.id}`, { name });
      toast.success("Category updated!");
      setOpen(false); 
      router.refresh()
    } catch (err) {
      toast.error(err?.response?.data?.error || err.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">Edit</Button>
      </DialogTrigger>
      <DialogContent className="space-y-4 bg-neutral-100">
        <DialogHeader>
          <DialogTitle>Edit Category</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <label>Name</label>
          <input
            className="w-full border px-3 py-2 rounded-xl bg-white"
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
