"use client";

import React, { useEffect, useState } from "react";
import {
  UtensilsCrossed,
  ListOrdered,
  Clock,
  ChevronRight,
} from "lucide-react";
import { MdDeliveryDining } from "react-icons/md";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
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
export default function OngoingOrders({ orders: initialOrders }) {
  const [orders, setOrders] = useState(initialOrders || []);
  const [now, setNow] = useState(Date.now());
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: session } = useSession();
  const businessId = session?.user.businessId;
  const { socket, isConnected } = useSocket(businessId);

  // Detect notification support
  const notificationsSupported = typeof window !== "undefined" && "Notification" in window;

  // Ask for notification permission (only if supported)
  useEffect(() => {
    if (notificationsSupported && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, [notificationsSupported]);

  // Sync props → state
  useEffect(() => {
    setOrders(initialOrders || []);
  }, [initialOrders]);

  // Refresh every 30s
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Socket updates
  useEffect(() => {
    if (!socket || !isConnected) return;

    const onOrderUpdate = (payload) => {
      if (!payload?.order) return;
      const updatedOrder = payload.order;

      // Only notify if supported
      if (
        updatedOrder.status === "ready" &&
        notificationsSupported &&
        Notification.permission === "granted"
      ) {
        new Notification(`Order #${updatedOrder.id} is ready`, {
          body:
            updatedOrder.type === "dine_in"
              ? `Table #${updatedOrder?.table?.name}`
              : "Delivery order ready",
          icon: "/apple-touch-icon-precomposed.png",
        });
      }
      setOrders((prev) => {
        const idx = prev.findIndex((o) => o.id === updatedOrder.id);
        if (idx > -1) {
          const copy = [...prev];
          copy[idx] = updatedOrder;
          return copy;
        }
        return [updatedOrder, ...prev];
      });
    };

    socket.on("order-approved", onOrderUpdate);
    socket.on("order-status-update", onOrderUpdate);

    return () => {
      socket.off("order-approved", onOrderUpdate);
      socket.off("order-status-update", onOrderUpdate);
    };
  }, [socket, isConnected, notificationsSupported]);

  // Confirm serve
  const serveOrder = async (orderId) => {
    try {
      await axios.patch(`/api/order/serve/${orderId}`);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: "on_dine" } : o
        )
       
      );
    } catch (err) {
      console.error("Failed to serve order", err);
    }
  };

  if (!orders || orders.length === 0) return null;

  return (
    <>
      <div className="px-4 py-2">
        <div className="flex items-center justify-between mb-1">
          <h1 className="text-lg font-semibold text-foreground">Order Queue</h1>
          <button className="flex items-center text-primary font-medium text-xs hover:underline hover:text-primary-dark">
            See All <ChevronRight className="w-3 h-3 ml-1" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
          {orders.map((order) => {
            const minutes = Math.floor((now - new Date(order.createdAt)) / 60000);
            return (
              <div
                key={order.id}
                onClick={() => {
                  if (order.status === "ready") {
                    setSelectedOrder(order);
                    setConfirmOpen(true);
                  }
                }}
                className="cursor-pointer min-w-[200px] max-w-[220px] bg-card shadow-sm rounded-xl px-3 py-2 text-sm flex flex-col justify-between border hover:shadow-md hover:scale-[1.01] transition-all"
              >
                <div className="flex justify-between items-center mb-2">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${getStatusColor(
                      order.status
                    )}`}
                  >
                    {order.status}
                  </span>
                  <div
                    className={`flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full ${getTimeColor(
                      minutes
                    )}`}
                  >
                    <Clock className="w-3.5 h-3.5 mr-1" />
                    {minutes}m
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center text-muted-foreground font-semibold text-base">
                    {order.type === "dine_in" ? (
                      <div className="flex items-center">
                        <UtensilsCrossed className="w-4 h-4 mr-1 text-primary" />
                        Table #{order?.table?.name}
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <MdDeliveryDining size={22} className="mr-1 text-primary" />
                        <span className="text-card-foreground">Delivery</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center text-muted-foreground text-xs">
                    <ListOrdered className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                    Items: {order._count?.items ?? order.items?.length ?? 0}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Serve this order?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            You’re about to mark Order #{selectedOrder?.id} as <b>on_dine</b>.
            This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                serveOrder(selectedOrder.id);
                setConfirmOpen(false);
              }}
            >
              Serve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
