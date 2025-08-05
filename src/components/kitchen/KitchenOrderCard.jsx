"use client";

import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import axios from "axios";

export function KitchenOrderCard({ order }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const timeWaiting = formatDistanceToNow(new Date(order.createdAt), {
    addSuffix: true,
  });

  const updateStatus = async (nextStatus) => {
    try {
      setLoading(true);
      const res = await axios.patch(`/api/kitchen/${order.id}`, {
        status: nextStatus,
      });

      if (res.status === 200) {
        toast.success(`Order marked as ${nextStatus}`);
        router.refresh(); // ✅ trigger kitchen refresh
      } else {
        toast.error("Failed to update status");
      }
    } catch (error) {
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border rounded-xl p-4 shadow-sm bg-white space-y-3">
      <div className="text-sm text-muted-foreground">
        Table: <span className="font-medium">{order.table?.name || "N/A"}</span> ·{" "}
        Guests: {order.guests} · <span className="italic">{timeWaiting}</span>
      </div>

      <div>
        <h3 className="font-semibold">Items:</h3>
        <ul className="pl-4 list-disc space-y-2 text-sm">
          {order.items.map((item) => (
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
                    {item.modifierSelections.map((mod) => (
                      <li key={mod.id}>Option: {mod.modifierOption.name}</li>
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
            variant="secondary"
            disabled={loading}
          >
            {loading ? "Updating..." : "Mark as Ready"}
          </Button>
        )}
      </div>
    </div>
  );
}
