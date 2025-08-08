"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Terminal, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function DeleteDishDialog({ dishId, onDelete }) {
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    try {
      setLoading(true);

      const res = await axios.delete(`/api/admin/menu/dishes/${dishId}`);
      if (res.status !== 200) {
        throw new Error(res.data.message || "Failed to delete dish");
      }
      toast.success("Dish deleted");
      onDelete?.();
      setIsOpen(false);
      router.refresh(); // Refresh the current page to reflect changes
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Deletion failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="destructive">
          <Trash2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Dish</DialogTitle>
          <DialogDescription>
            <Alert variant="destructive">
              <Trash2 className="text-lg" />
              <AlertTitle>Delete dish</AlertTitle>
              <AlertDescription>
            Are you sure you want to delete this dish? This action cannot be undone.
              </AlertDescription>
            </Alert>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
