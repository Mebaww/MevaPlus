"use client";

import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { useState } from "react";
import toast from "react-hot-toast";
import axios from "axios";
import { useSocket } from "@/hooks/use-socket";
import { useSession } from "next-auth/react";

export function KitchenOrderCard({ order: initialOrder, socket, isConnected }) {
  // Use local state for optimistic updates
  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(false);
  const { data: session } = useSession();
  const restaurantId = session?.user.restaurantId;

  // Sync initial order prop with local state when it changes from outside
  useState(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  if (!order || !order.id) {
    return null; // Don't render anything if the order prop is invalid
  }

  const timeWaiting = formatDistanceToNow(new Date(order.createdAt), {
    addSuffix: true,
  });

  const updateStatus = async (nextStatus) => {
    if (!isConnected || !socket) {
      toast.error("Real-time updates are unavailable. Please refresh manually.");
      return;
    }

    const previousStatus = order.status;
    const previousOrder = { ...order };

    // Optimistically update the status in the UI immediately
    setOrder(prevOrder => ({
      ...prevOrder,
      status: nextStatus
    }));

    try {
      setLoading(true);
      const res = await axios.patch(`/api/kitchen/${order.id}`, {
        status: nextStatus,
      });

      if (res.status === 200) {
        toast.success(`Order marked as ${nextStatus}`);
        const updatedOrder = res.data;

        // The socket event will now correctly update all other clients, including the main KitchenClientPage.
        socket.emit("order-status-update", {
          order: updatedOrder,
          room: restaurantId,
        });
        // console.log("Order Status updated: ", updatedOrder);
      } else {
        toast.error("Failed to update status. Reverting change.");
        // Revert the status if the server call fails
        setOrder(previousOrder);
      }
    } catch (error) {
      toast.error("Something went wrong. Reverting change.");
      // Revert the status on network error
      setOrder(previousOrder);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border rounded-xl p-4 shadow-sm bg-background space-y-3">
      <div className="text-sm text-muted-foreground">
        Table: <span className="font-medium">{order.table?.name || "N/A"}</span> ·{" "}
        Guests: {order.guests} · <span className="italic">{timeWaiting}</span>
      </div>
      <div>
        <h3 className="font-semibold">Items:</h3>
        <ul className="pl-4 list-disc space-y-2 text-sm">
          {(order.items || []).map((item) => (
            <li key={item.id}>
              <div>
                {item.dish?.name} × {item.quantity} —{" "}
                <span className="text-muted-foreground">{item.totalPrice} ETB</span>
              </div>
              {item.note && (
                <div className="text-xs text-yellow-800 mt-1">📝 Note: {item.note}</div>
              )}
              {item.modifierSelections.length > 0 && (
                <div className="text-xs text-muted-foreground mt-1">
                  Modifiers:
                  <ul className="pl-4 list-disc">
                    {item.modifierSelections?.map((mod) => (
                      <li key={mod.id}>Option: {mod?.modifierOption?.name}</li>
                    ))}
                  </ul>
                </div>
              )}
              {item.addOns.length > 0 && (
                <div className="text-xs text-muted-foreground mt-1">
                  Add-ons:
                  <ul className="pl-4 list-disc">
                    {item.addOns.map((addOn, i) => (
                      <li key={i}>
                        {addOn.name} × {addOn.quantity} (+{addOn.price} ETB)
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-2 space-x-2">
        {order.status === "confirmed" && (
          <Button onClick={() => updateStatus("preparing")} disabled={loading}>
            {loading ? "Updating..." : "Mark as Preparing"}
          </Button>
        )}
        {order.status === "preparing" && (
          <Button
            onClick={() => updateStatus("ready")}
            variant=""
            className={'text-white'}
            disabled={loading}
          >
            {loading ? "Updating..." : "Mark as Ready"}
          </Button>
        )}
      </div>
    </div>
  );
}