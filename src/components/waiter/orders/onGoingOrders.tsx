"use client";

import React, { useEffect, useState } from "react";
import {
  UtensilsCrossed,
  ListOrdered,
  Clock,
  CloudOff,
  User,
} from "lucide-react";
import { MdDeliveryDining } from "react-icons/md";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { OrderStatus, OrderSummary } from "@/types/pos";

const getTimeColor = (minutes: number) => {
  if (minutes < 5)
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (minutes < 10) return "bg-amber-50 text-amber-700 border border-amber-200";
  return "bg-red-50 text-red-700 border border-red-200";
};

const getStatusColor = (status: OrderStatus) => {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "cancelled":
      return "bg-gray-100 text-gray-600 border border-gray-200";
    case "preparing":
      return "bg-blue-100 text-blue-800 border border-blue-200";
    case "ready":
      return "bg-purple-100 text-purple-800 border border-purple-200";
    case "served":
      return "bg-primary/10 text-white border border-primary/20";
    default:
      return "bg-card text-card-foreground border border-gray-200";
  }
};

export type OngoingOrderSummary = OrderSummary & {
  pendingSync?: boolean;
  _count?: { items: number };
};

export interface OngoingOrdersProps {
  orders: OngoingOrderSummary[];
  onServe: (orderId: number) => void;
}

export default function OngoingOrders({ orders, onServe }: OngoingOrdersProps) {
  const [now, setNow] = useState(Date.now());
  const [selectedOrder, setSelectedOrder] = useState<OngoingOrderSummary | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [timeSinceOrder, setTimeSinceOrder] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedOrder) {
      const updatedSelectedOrder = orders.find(
        (o) => o.id === selectedOrder.id
      );
      setSelectedOrder(updatedSelectedOrder || null);
    }
  }, [orders, selectedOrder]);

  useEffect(() => {
    if (selectedOrder) {
      const minutes = Math.floor(
        (now - new Date(selectedOrder.createdAt).getTime()) / 60000
      );
      setTimeSinceOrder(minutes);
    }
  }, [selectedOrder, now]);

  if (!orders || orders.length === 0) return null;

  return (
    <>
      <div className="px-3">
        <h1 className="text-lg font-semibold text-foreground mb-2">
          Ongoing Orders
        </h1>
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
          {orders.map((order) => {
            const minutes = Math.floor(
              (now - new Date(order.createdAt).getTime()) / 60000
            );
            const isOfflineOrder = order.pendingSync;
            const isReady = order.status === "ready";
            const orderKey = isOfflineOrder
              ? `offline-${order.offlineId}`
              : `online-${order.id}`;

            return (
              <div
                key={orderKey}
                onClick={() => {
                  setSelectedOrder(order);
                  setDialogOpen(true);
                }}
                className={`cursor-pointer min-w-[200px] max-w-[220px] bg-card shadow-sm rounded-xl px-3 py-2 flex flex-col justify-between border transition-all ${isReady ? 'hover:scale-[1.02] shadow-md animate-pulse' : 'hover:scale-[1.01] hover:shadow-md'}`}
              >
                <div className="flex justify-between items-center mb-2">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${getStatusColor(order.status)}`}
                  >
                    {order.status}
                  </span>
                  {isOfflineOrder && (
                    <div className="flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200">
                      <CloudOff className="w-3 h-3 mr-1" /> Queued
                    </div>
                  )}
                  <div
                    className={`flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full ${getTimeColor(minutes)}`}
                  >
                    <Clock className="w-3.5 h-3.5 mr-1" /> {minutes}m
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center text-foreground font-semibold text-base">
                    {order.type === "dine_in" ? (
                      <div className="flex items-center">
                        <UtensilsCrossed className="w-4 h-4 mr-1 text-primary" />
                        Table #{order?.table?.name}
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <MdDeliveryDining
                          size={22}
                          className="mr-1 text-primary"
                        />
                        Delivery
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between items-center text-muted-foreground text-xs">
                    <div className="flex items-center">
                      <ListOrdered className="w-3.5 h-3.5 mr-1" />
                      {order._count?.items ?? order.items?.length ?? 0} items
                    </div>
                    <div>{isOfflineOrder ? "Queued Offline" : `Order ID: ${order.id}`}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[425px] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedOrder?.pendingSync || (selectedOrder?.id && selectedOrder.id < 0)
                ? "Offline Queued Order"
                : `Order #${selectedOrder?.id} Details`}
            </DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4 text-sm text-foreground">
              <div className="flex flex-col space-y-1">
                <div className="flex items-center justify-between text-base">
                  <span className="font-semibold text-popover-foreground">
                    Order Total:
                  </span>
                  <span className="font-bold">
                    ETB {selectedOrder.total.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <User className="w-4 h-4" />
                    <span className="text-xs">
                      Taken by: {selectedOrder.user?.name || "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    <span className="text-xs">{timeSinceOrder} minutes ago</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-base">Items</h3>
                <ul className="space-y-3">
                  {selectedOrder.items?.map((item) => (
                    <li key={item.id} className="border-b pb-2 last:border-b-0 last:pb-0">
                      <div className="flex justify-between items-center font-medium">
                        <span>
                          {item.name} x {item.quantity}
                        </span>
                        <span>ETB {item.totalPrice.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                      </div>
                      {item.addOns && item.addOns.length > 0 && (
                        <div className="text-xs text-muted-foreground mt-1 ml-2">
                          <span className="font-semibold">Add-ons:</span>
                          <ul className="list-disc ml-4">
                            {item.addOns.map((addon, index) => (
                              <li key={index}>
                                {addon.name} (+ETB {addon.price || 0})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {item.modifierSelections && item.modifierSelections.length > 0 && (
                        <div className="text-xs text-muted-foreground mt-1 ml-2">
                          <span className="font-semibold">Modifiers:</span>
                          <ul className="list-disc ml-4">
                            {item.modifierSelections.map((modifier, index) => (
                              <li key={index}>
                                {modifier.modifierOption?.name} (+ETB {modifier.modifierOption?.price || 0})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {item.note && (
                        <p className="mt-1 text-xs text-muted-foreground italic">
                          Note: {item.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <DialogFooter className="mt-4">
            {selectedOrder?.status === "ready" && (
              <Button
                variant={"secondary"}
                onClick={() => {
                  onServe(selectedOrder.id);
                  setDialogOpen(false);
                }}
                className={"w-full"}
                disabled={selectedOrder?.pendingSync}
              >
                Serve
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
