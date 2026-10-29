"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisitSummary } from "@/types/pos";

export interface ViewOrderDialogProps {
  open: boolean;
  onClose: (open: boolean) => void;
  visit: VisitSummary | null;
}

export default function ViewOrderDialog({ open, onClose, visit }: ViewOrderDialogProps) {
  if (!visit) return null;

  const visitTotal = (visit.orders || []).reduce((sum, o) => sum + (o.total || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {visit.orders.length > 0
              ? `${visit.orders.length} order${visit.orders.length > 1 ? "s" : ""}`
              : "1 order"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {visit.orders.map((order) => {
            const orderTotal = order.total || 0;
            return (
              <div
                key={order.id}
                className="border rounded-lg p-4 shadow-sm bg-card"
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="text-sm text-muted-foreground capitalize">
                      Taken by:{" "}
                      <span className="font-medium">
                        {order.user?.name || "Unknown"}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground capitalize">
                      Status: {order.status}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Created: {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium block mb-1 ${
                        order.status === "completed"
                          ? "bg-green-100 text-green-800"
                          : order.status === "cancelled"
                            ? "bg-red-100 text-red-800"
                            : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {order.status}
                    </span>
                    <p className="font-semibold text-lg">
                      {orderTotal.toLocaleString("en-US", {
                        style: "currency",
                        currency: "ETB",
                      })}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between items-start py-2 border-b last:border-0"
                    >
                      <div className="flex-1">
                        <p className="font-medium">
                          {item.name}{" "}
                          <span className="text-sm text-muted-foreground">
                            × {item.quantity}
                          </span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.totalPrice.toLocaleString("en-US", {
                            style: "currency",
                            currency: "ETB",
                          })}
                        </p>
                        {item.note && (
                          <p className="text-xs text-muted-foreground">
                            Note: {item.note}
                          </p>
                        )}
                        {item.modifierSelections && item.modifierSelections.length > 0 && (
                          <div className="mt-1 space-y-1 text-xs text-muted-foreground">
                            {item.modifierSelections.map((selection) => (
                              <div key={selection.id}>
                                <span className="font-medium">
                                  {selection.modifierGroup?.name}:
                                </span>{" "}
                                {selection.modifierOption?.name}
                                {selection.quantity && selection.quantity > 1
                                  ? ` (${selection.quantity}x)`
                                  : ""}
                                {selection.modifierOption?.price && selection.modifierOption.price > 0
                                  ? ` (+${selection.modifierOption.price.toLocaleString(
                                      "en-US",
                                      {
                                        style: "currency",
                                        currency: "ETB",
                                      }
                                    )})`
                                  : ""}
                              </div>
                            ))}
                          </div>
                        )}

                        {item.addOns && item.addOns.length > 0 && (
                          <div className="text-xs text-muted-foreground mt-1">
                            Add-ons:{" "}
                            {item.addOns
                              .map(
                                (addon) => `${addon.name} (${addon.quantity}x)`
                              )
                              .join(", ")}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Visit total summary */}
          <div className="border-t pt-4 text-right">
            <p className="text-lg font-semibold">
              Total:{" "}
              {visitTotal.toLocaleString("en-US", {
                style: "currency",
                currency: "ETB",
              })}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
