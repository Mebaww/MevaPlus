"use client";

import React, { useState, useEffect } from "react";
import axios from "axios";

import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import { Minus, Plus, Loader2, Ban } from "lucide-react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AddOnItem } from "@/types/cart";
import { OrderSummary, VisitSummary } from "@/types/pos";

interface AddOnSectionProps {
  title: string;
  addons: AddOnItem[];
  currentAddOns: Record<string | number, number>;
  updateQty: (addOnId: number | string, delta: number) => void;
  loading: boolean;
}

// Reusable Add-on Section
function AddOnSection({
  title,
  addons,
  currentAddOns,
  updateQty,
  loading,
}: AddOnSectionProps) {
  return (
    <Card className="rounded-2xl p-4 shadow-sm">
      <h3 className="text-base font-semibold mb-3">{title}</h3>
      <ScrollArea className="pr-2">
        <div className="space-y-3">
          {addons.map((addon) => {
            const priceNumber = Number(addon.price) || 0;
            return (
              <div
                key={addon.id}
                className="flex justify-between items-center pb-2 border-b last:border-0"
              >
                <span className="text-sm">
                  {addon.name}{" "}
                  <span className="text-muted-foreground">
                    ({priceNumber.toLocaleString("en-US", {
                      style: "currency",
                      currency: "ETB",
                    })})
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
            );
          })}
        </div>
      </ScrollArea>
    </Card>
  );
}

export interface AddOnModalProps {
  visitId: number;
  placeholderDishId: number | null;
  allAvailableAddOns: AddOnItem[];
  initialSelectedAddOns?: Record<string | number, number>;
  onClose: () => void;
}

export default function AddOnModal({
  visitId,
  placeholderDishId,
  allAvailableAddOns,
  initialSelectedAddOns = {},
  onClose,
}: AddOnModalProps) {
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  const allAddOns = allAvailableAddOns;

  const [currentAddOns, setCurrentAddOns] = useState<Record<string | number, number>>({});
  const [loading, setLoading] = useState(false);

  // Initialize state with the prop
  useEffect(() => {
    setCurrentAddOns(initialSelectedAddOns);
  }, [initialSelectedAddOns]);

  const updateQty = (addOnId: number | string, delta: number) => {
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
      const addOn = allAddOns.find((a) => String(a.id) === String(id));
      return {
        addOnId: parseInt(id, 10),
        name: addOn?.name || "",
        price: addOn?.price || 0,
        quantity,
      };
    });

    if (selected.length === 0) {
      toast.error("Please select at least one add-on.");
      return;
    }

    if (!placeholderDishId) {
      toast.error("Error: Cannot create add-on order. Please add a dish first.");
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post("/api/order/addOns", {
        visitId,
        dishId: placeholderDishId,
        addOns: selected,
      });
      const data = unwrapApiData(res.data) as {
        visit: VisitSummary;
        order: OrderSummary;
      };

      toast.success("Add-ons updated for visit");

      if (socket && isConnected) {
        socket.emit("order-status-update", { order: data.order, room: restaurantId });
      }
      onClose();
    } catch (error) {
      console.error(error);
      toast.error(getApiErrorMessage(error, "Server error occurred."));
    } finally {
      setLoading(false);
    }
  };

  const modalTitle = "Manage Visit Add-ons";

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md rounded-2xl bg-card">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {modalTitle}
          </DialogTitle>
        </DialogHeader>

        {/* Add-on lists */}
        <div className="space-y-4 pr-1">
          {allAddOns.length > 0 ? (
            <AddOnSection
              title="Available Add-ons"
              addons={allAddOns}
              currentAddOns={currentAddOns}
              updateQty={updateQty}
              loading={loading}
            />
          ) : (
            <Card className="p-6 flex items-center justify-center text-muted-foreground">
              <Ban className="mr-2 h-4 w-4" />
              No add-ons available for any dish in this visit.
            </Card>
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="pt-4">
          <Button
            onClick={handleSubmit}
            disabled={loading || allAddOns.length === 0}
            className="rounded-xl flex-1"
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              "Submit"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
