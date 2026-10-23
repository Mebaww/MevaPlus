"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import toast from "react-hot-toast";
import axios from "axios";
import { useSession } from "next-auth/react";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { Badge } from "../ui/badge";
import { OrderStatus, OrderSummary } from "@/types/pos";
import { SocketLike } from "@/types/cart";

export interface KitchenOrderCardProps {
  order: OrderSummary;
  socket?: SocketLike;
  isConnected?: boolean;
}

export function KitchenOrderCard({ order: initialOrder, socket, isConnected }: KitchenOrderCardProps) {
  const [order, setOrder] = useState<OrderSummary>(initialOrder);
  const [loading, setLoading] = useState(false);
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;

  // Sync with external changes (API fetch or socket)
  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  if (!order?.id) return null;

  const timeWaiting = formatDistanceToNow(new Date(order.createdAt), {
    addSuffix: true,
  });

  const updateStatus = async (nextStatus: OrderStatus) => {
    if (!isConnected || !socket) {
      toast.error("Real-time updates unavailable. Refresh manually.");
      return;
    }

    const previousOrder = { ...order };
    setOrder((prev) => ({ ...prev, status: nextStatus })); // optimistic update

    try {
      setLoading(true);
      const res = await axios.patch(`/api/kitchen/${order.id}`, {
        status: nextStatus,
      });
      const updatedOrder = unwrapApiData(res.data) as OrderSummary;

      toast.success(`Order marked as ${nextStatus}`);
      socket.emit("order-status-update", {
        order: updatedOrder,
        room: restaurantId,
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Update failed. Reverted."));
      setOrder(previousOrder);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border rounded-xl p-4 shadow-sm bg-background space-y-3">
      {/* Header: Table + Time */}
      <div className="flex justify-between items-center text-sm font-medium">
        <Badge variant={"outline"}>{order.table?.name || "Delivery"}</Badge> · Guests {order.guests}
        <span className="text-muted-foreground">{timeWaiting}</span>
      </div>

      {/* Items */}
      <ul className="space-y-2 text-sm">
        {order.items?.map((item) => (
          <li key={item.id} className="border-b pb-2 last:border-0">
            {/* Dish name */}
            <div className="font-semibold">
              {item.dish?.name || item.name} × {item.quantity}
            </div>

            {/* Notes */}
            {item.note && (
              <div className="text-xs text-yellow-700 mt-1">📝 {item.note}</div>
            )}

            {/* Modifiers */}
            {item.modifierSelections && item.modifierSelections.length > 0 && (
              <div className="text-xs text-muted-foreground mt-1">
                <span className="font-semibold">Mods:</span>
                <ul className="ml-2 list-disc">
                  {item.modifierSelections.map((mod) => (
                    <li key={mod.id}>{mod.modifierOption?.name}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Add-ons */}
            {item.addOns && item.addOns.length > 0 && (
              <div className="text-xs text-muted-foreground mt-1">
                <span className="font-semibold">Add-ons:</span>
                <ul className="ml-2 list-disc">
                  {item.addOns.map((a) => (
                    <li key={a.id}>
                      {a.name} × {a.quantity}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Action buttons */}
      <div className="pt-2">
        {order.status === "ordered" && (
          <Button
            onClick={() => updateStatus("preparing")}
            disabled={loading}
            className="w-full bg-[#03513e] text-white"
          >
            {loading ? "Updating..." : "Mark as Preparing"}
          </Button>
        )}
        {order.status === "preparing" && (
          <Button
            onClick={() => updateStatus("ready")}
            disabled={loading}
            className="w-full bg-[#F0B949] text-white"
          >
            {loading ? "Updating..." : "Mark as Ready"}
          </Button>
        )}
      </div>
    </div>
  );
}
