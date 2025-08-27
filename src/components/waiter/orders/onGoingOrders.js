"use client";

import React, { useEffect, useState } from "react";
import {
  UtensilsCrossed,
  ListOrdered,
  Clock,
  CloudCheck,
  CloudOff,
} from "lucide-react";
import { MdDeliveryDining } from "react-icons/md";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";

const getTimeColor = (minutes) => {
  if (minutes < 5)
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (minutes < 10) return "bg-amber-50 text-amber-700 border border-amber-200";
  return "bg-red-50 text-red-700 border border-red-200";
};

const getStatusColor = (status) => {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "pending":
      return "bg-amber-100 text-amber-800 border border-amber-200";
    case "cancelled":
      return "bg-gray-100 text-gray-600 border border-gray-200";
    case "preparing":
      return "bg-blue-100 text-blue-800 border border-blue-200";
    case "ready":
      return "bg-purple-100 text-purple-800 border border-purple-200";
    case "on_dine":
      return "bg-primary/10 text-primary border border-primary/20";
    default:
      return "bg-card text-card-foreground border border-gray-200";
  }
};

export default function OngoingOrders({ orders }) {
  const [now, setNow] = useState(Date.now());
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // This hook is okay because it's only for time display, not data fetching
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const serveOrder = async (orderId) => {
    if (!navigator.onLine) {
      toast.error("You are offline. Cannot serve orders from the server.");
      return;
    }
    try {
      await axios.patch(`/api/order/serve/${orderId}`);
      toast.success(`Order #${orderId} marked as on dine`);
      setDialogOpen(false);
      // NOTE: You no longer need to manually update state here.
      // The parent component's socket listener will trigger a re-fetch,
      // and this component will automatically re-render with the new data.
    } catch (err) {
      console.error(err);
      toast.error("Failed to serve order");
    }
  };

  if (!orders || orders.length === 0) return null;

  return (
    <>
      <div className="px-4 py-2">
        <h1 className="text-lg font-semibold text-foreground mb-2">
          Ongoing Orders
        </h1>
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
          {orders.map((order) => {
            const minutes = Math.floor(
              (now - new Date(order.createdAt).getTime()) / 60000
            );
            const isOfflineOrder = order.pendingSync;
            const orderKey = isOfflineOrder ? `offline-${order.offlineId}` : `online-${order.id}`;

            return (
              <div
                key={orderKey}
                onClick={() => {
                  setSelectedOrder(order);
                  setDialogOpen(true);
                }}
                className="cursor-pointer min-w-[200px] max-w-[220px] bg-card shadow-sm rounded-xl px-3 py-2 flex flex-col justify-between border hover:shadow-md hover:scale-[1.01] transition-all"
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
                  <div className="flex items-center text-muted-foreground text-xs">
                    <ListOrdered className="w-3.5 h-3.5 mr-1" />
                    {order._count?.items ?? order.items?.length ?? 0} items
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Order #{selectedOrder?.id || selectedOrder?.offlineId} Details
            </DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-2 text-sm text-foreground">
              <p>Type: {selectedOrder.type}</p>
              {selectedOrder.type === "dine_in" && (
                <p>Table: {selectedOrder?.table?.name}</p>
              )}
              <p>
                Status: <b>{selectedOrder.status}</b>
              </p>
              <p>Items:</p>
              <ul className="list-disc ml-5">
                {selectedOrder.items?.map((item) => (
                  <li key={item.id || item.name}>
                    {item.name} x {item.quantity}
                  </li>
                ))}
              </ul>
              <p>
                Total: <b>ETB {selectedOrder.total}</b>
              </p>
            </div>
          )}
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => serveOrder(selectedOrder.id)}
              className={"text-white"}
              disabled={selectedOrder?.pendingSync}
            >
              Serve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}