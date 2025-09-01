"use client";

import { useState } from "react";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import toast from "react-hot-toast";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export default function AddOnModal({ orderId, dish, onClose }) {
  const allAddOns =
    dish?.directAddOns?.map((a) => ({
      addOnId: a.id,
      name: a.name,
      price: a.price,
      quantity: 0,
    })) || [];

  const [addons, setAddons] = useState(allAddOns);
  const [loading, setLoading] = useState(false);

  const updateQty = (index, delta) => {
    setAddons((prev) =>
      prev.map((a, i) =>
        i === index ? { ...a, quantity: Math.max(0, a.quantity + delta) } : a
      )
    );
  };

  const handleSubmit = async () => {
    const selected = addons.filter((a) => a.quantity > 0);
    if (selected.length === 0) return onClose();

    setLoading(true);
    try {
      const res = await axios.post("/api/order/addOns", {
        orderId,
        dishId: dish.id,
        addOns: selected,
      });

      if (res.data.success) {
        toast.success("Add-ons added");
        onClose();
      } else {
        toast.error("Failed to add add-ons.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Server error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={true} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Add-ons for {dish.name}</AlertDialogTitle>
        </AlertDialogHeader>

        <div className="space-y-3 max-h-64 overflow-y-auto px-1">
          {addons.length > 0 ? (
            addons.map((addon, index) => (
              <div
                key={addon.addOnId}
                className="flex justify-between items-center border-b pb-2"
              >
                <span className="text-sm text-muted-foreground">
                  {addon.name} ({addon.price.toFixed(2)} Br)
                </span>
                <div className="flex gap-2 items-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => updateQty(index, -1)}
                    disabled={addon.quantity === 0 || loading}
                  >
                    -
                  </Button>
                  <span className="min-w-[20px] text-center">
                    {addon.quantity}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => updateQty(index, 1)}
                    disabled={loading}
                  >
                    +
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-gray-500">
              No add-ons available for this dish.
            </p>
          )}
        </div>

        <AlertDialogFooter className="pt-4">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? "Submitting..." : "Submit"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
