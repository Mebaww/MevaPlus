"use client";

import { useState } from "react";
import axios from "axios";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import { Minus, Plus, Loader2, Ban } from "lucide-react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { Card } from "@/components/ui/card";

// 🔹 Reusable Add-on Section
function AddOnSection({ title, addons, currentAddOns, updateQty, loading }) {
  return (
    <Card className="rounded-2xl p-4 shadow-sm">
      <h3 className="text-base font-semibold mb-3">{title}</h3>
      <div className="space-y-3">
        {addons.map((addon) => (
          <div
            key={addon.id}
            className="flex justify-between items-center pb-2 border-b last:border-0"
          >
            <span className="text-sm">
              {addon.name}{" "}
              <span className="text-muted-foreground">
                ({addon.price.toFixed(2)} Br)
              </span>
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => updateQty(addon.id, -1)}
                disabled={(currentAddOns[addon.id] || 0) === 0 || loading}
                className="h-9 w-9 rounded-full"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-6 text-center font-medium">
                {currentAddOns[addon.id] || 0}
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => updateQty(addon.id, 1)}
                disabled={loading}
                className="h-9 w-9 rounded-full"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function AddOnModal({ orderId, dish, onClose, globalAddOns }) {
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  const [currentAddOns, setCurrentAddOns] = useState(() => {
    const initial = {};
    dish?.directAddOns?.forEach((addOn) => {
      initial[addOn.id] = addOn.quantity || 0;
    });
    return initial;
  });
  const [loading, setLoading] = useState(false);

  const updateQty = (addOnId, delta) => {
    setCurrentAddOns((prev) => {
      const newQty = Math.max(0, (prev[addOnId] || 0) + delta);
      if (newQty === 0) {
        const { [addOnId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [addOnId]: newQty };
    });
  };

  const handleSubmit = async () => {
    const selected = Object.entries(currentAddOns).map(([id, quantity]) => {
      const allAddOns = [...(dish?.directAddOns || []), ...(globalAddOns || [])];
      const addOn = allAddOns.find((a) => a.id === parseInt(id));
      return { addOnId: parseInt(id), name: addOn?.name, price: addOn?.price, quantity };
    });

    if (selected.length === 0) {
      toast.error("Please select at least one add-on.");
      return;
    }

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
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent className="max-w-md rounded-2xl bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-bold">
            Add-ons for {dish.name}
          </AlertDialogTitle>
        </AlertDialogHeader>

        {/* Beta banner */}
        <div className="mb-3 rounded-lg bg-amber-100 text-amber-800 text-sm px-3 py-2">
          ⚠️ Beta feature: Select add-ons from the cart for more reliable service.
        </div>

        {/* Add-on lists */}
        <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
          {dish?.directAddOns?.length > 0 && (
            <AddOnSection
              title="Dish-Specific Add-ons"
              addons={dish.directAddOns}
              currentAddOns={currentAddOns}
              updateQty={updateQty}
              loading={loading}
            />
          )}
          {globalAddOns?.length > 0 && (
            <AddOnSection
              title="Global Add-ons"
              addons={globalAddOns}
              currentAddOns={currentAddOns}
              updateQty={updateQty}
              loading={loading}
            />
          )}

          {!(dish?.directAddOns?.length || globalAddOns?.length) && (
            <Card className="p-6 flex items-center justify-center text-muted-foreground">
              <Ban className="mr-2 h-4 w-4" />
              No add-ons available for this dish.
            </Card>
          )}
        </div>

        {/* Footer */}
        <AlertDialogFooter className="pt-4">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-xl"
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              "Submit"
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
