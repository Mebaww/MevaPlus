"use client";

import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import axios from "axios";
import { useSession } from "next-auth/react";
import { Badge } from "../ui/badge";

export function KitchenOrderCard({ order: initialOrder, socket, isConnected, onOrderUpdate }) {
  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(false);
  const { data: session } = useSession();
  const restaurantId = session?.user.restaurantId;

  // Sync with external changes (API fetch or socket)
  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  if (!order?.id) return null;

  const timeWaiting = formatDistanceToNow(new Date(order.createdAt), {
    addSuffix: true,
  });

  const updateStatus = async (nextStatus) => {
    if (!isConnected || !socket) {
      toast.error("Real-time updates unavailable. Refresh manually.");
      return;
    }

    const previousOrder = { ...order };
    
    // Optimistic update
    setOrder((prev) => ({ ...prev, status: nextStatus }));

    try {
      setLoading(true);
      const response = await axios.patch(`/api/kitchen/${order.id}`, {
        status: nextStatus,
      });

      if (response.data.success) {
        toast.success(`Order marked as ${nextStatus}`);
  
        const updatedOrder = response.data.order;
        
        // Update local state with the actual response data
        setOrder(updatedOrder);
 
        socket.emit("order-status-update", {
          order: updatedOrder,
          room: restaurantId,
        });

        // Call parent callback if provided
        if (onOrderUpdate) {
          onOrderUpdate({ order: updatedOrder });
        }
   
      } else {
        throw new Error("API returned success: false");
      }
    } catch (err) {
      console.error("Failed to update order status:", err);
      toast.error("Update failed. Reverted.");
      
      // Revert optimistic update
      setOrder(previousOrder);
      
      // Show more specific error message
      if (err.response?.data?.error) {
        toast.error(`Update failed: ${err.response.data.error}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border rounded-xl p-4 shadow-sm bg-background space-y-3">
      {/* Header: Table + Time */}
      <div className="flex justify-between items-center text-sm font-medium">
        <Badge variant={'outline'}>
          {order.table?.name || "Delivery"} · Guests {order.guests}
        </Badge>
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
            {item.modifierSelections?.length > 0 && (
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
            {item.addOns?.length > 0 && (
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
            className="w-full bg-[#03513e] text-white hover:bg-[#03513e]/90"
          >
            {loading ? "Updating..." : "Mark as Preparing"}
          </Button>
        )}
        {order.status === "preparing" && (
          <Button
            onClick={() => updateStatus("ready")}
            disabled={loading}
            className="w-full bg-[#F0B949] text-white hover:bg-[#F0B949]/90"
          >
            {loading ? "Updating..." : "Mark as Ready"}
          </Button>
        )}
        {order.status === "ready" && (
          <div className="text-center text-sm text-green-600 font-medium py-2">
            Ready for serving
          </div>
        )}
      </div>
    </div>
  );
}