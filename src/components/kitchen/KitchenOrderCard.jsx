"use client";

import { Button } from "@/components/ui/button";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import toast from "react-hot-toast";

export function KitchenOrderCard({ order }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter()
  const updateStatus = (nextStatus) => {
    startTransition(async () => {
      const res = await axios.patch(`/api/kitchen/${order.id}`, {
        status: `${nextStatus}`,
      });
      console.log(res);
      if (res.status === 200) {
        toast.success(`Order marked as ${nextStatus}`);
        router.refresh();
      } else {
        toast.error("Failed to update status");
      }
    });
  };

  return (
    <div className="border rounded-xl p-4 shadow-sm bg-white">
      <div className="mb-2 text-sm text-muted-foreground">
        Table: {order.tableNumber || "N/A"}
      </div>
      <div className="font-semibold">Items:</div>
      <ul className="list-disc pl-5 text-sm">
        {order.items.map((item) => (
          <li key={item.id}>
            {item.dish.name} x{item.quantity}
          </li>
        ))}
      </ul>
      <div className="mt-4 space-x-2">
        {order.status === "confirmed" && (
          <Button
            onClick={() => updateStatus("preparing")}
            disabled={isPending}
          >
            Mark as Preparing
          </Button>
        )}
        {order.status === "preparing" && (
          <Button
            onClick={() => updateStatus("ready")}
            variant="secondary"
            disabled={isPending}
          >
           {isPending ? "Marking as Ready..." : "Mark as Ready"}
          </Button>
        )}
      </div>
    </div>
  );
}
