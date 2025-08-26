"use client";

import React from "react";
import { useSocket } from "@/hooks/use-socket";
import { useSession } from "next-auth/react";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { CheckCircle, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import axios from "axios";
import toast from "react-hot-toast";

const CashierCard = ({ pendingOrders, socket, isConnected }) => {
  const { data: session } = useSession();
  const businessId = session?.user.businessId;
  const router = useRouter();

  if (!pendingOrders || pendingOrders.length === 0) {
    return <p className="text-muted-foreground">No pending orders.</p>;
  }
  const handleSubmit = async (orderId) => {
    try {
      const res = await axios.patch(`/api/order/approve/cashier/${orderId}`);
      if (res.status === 200) {
        toast.success("Order approved successfully");
        const updatedOrder = res.data;
        console.log("updated Data: ", updatedOrder);

        if (socket && isConnected) {
          socket.emit("order-approved", {
            order: updatedOrder,
            room: businessId,
          });
          toast.success("Sent order to kitchen");
        } else {
          console.warn("Socket not connected, resorting to a refresh.");
          router.refresh();
        }
      }
    } catch (err) {
      console.error("Error approving order:", err);
      toast.error("Failed to approve order");
    }
  };
  const handeCancel = async (orderId) => {
    try {
      const res = await axios.post("/api/order/cancel", { orderId });
      if (res.status === 200) {
        toast.success("Order Cancelled successfully");
        router.refresh();
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to cancel order");
    }
  };

  return (
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 max-h-[calc(100vh-200px)] overflow-y-auto pr-2">
      {pendingOrders.map((order) => (
        <Card key={order.id} className="border  shadow-sm">
          <CardHeader>
            <CardTitle className="flex justify-between items-center text-base">
              <span className="font-semibold text-card-foreground">
                Order #{order.id}
              </span>
              <Badge variant="ghost" className="capitalize">
                {order.type}
              </Badge>
            </CardTitle>
          </CardHeader>

          <CardContent>
            <ul className="space-y-3">
              {order.items.map((item, index) => (
                <li key={index} className="text-sm">
                  <div className="flex justify-between font-medium text-card-foreground">
                    <span>
                      <span className="font-bold">{item.quantity}x</span>{" "}
                      {item.name}
                    </span>
                    <span>{item.totalPrice} Birr</span>
                  </div>

                  {item.modifierSelections?.length > 0 && (
                    <div className="text-xs text-muted-foreground ml-2 mt-1">
                      <span className="font-medium text-muted-foreground">
                        Modifiers:
                      </span>{" "}
                      {item.modifierSelections
                        .map(
                          (ms) =>
                            `${ms.modifierOption?.name}: ${ms.modifierOption?.price}`
                        )
                        .join(", ")}
                    </div>
                  )}

                  {item.addOns?.length > 0 && (
                    <div className="text-xs text-muted-foreground ml-2 mt-1">
                      <span className="font-medium text-muted-foreground">
                        Add-ons:
                      </span>{" "}
                      {item.addOns
                        .map((addOn) => `${addOn.name} (${addOn.quantity})`)
                        .join(", ")}
                    </div>
                  )}

                  {item.note && (
                    <div className="text-xs italic text-muted-foreground ml-2 mt-1">
                      Note: {item.note}
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {order.table && (
              <p className="mt-4 text-sm">
                <span className="font-bold text-popover-foreground">Table:</span>{" "}
                {order.table.name}
              </p>
            )}

            {order.user && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-semibold">User:</span> {order.user.name} (
                {order.user.phone})
              </p>
            )}
          </CardContent>

          <CardFooter className="flex justify-between items-center mt-2">
            <span className="font-bold text-popover-foreground text-base">
              Total: {order.total} Birr
            </span>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                onClick={() => handeCancel(order.id)}
              >
                <XCircle className="w-4 h-4 mr-2" /> Cancel
              </Button>
              <Button
                onClick={() => handleSubmit(order.id)}
                className="bg-primary text-white hover:bg-primary"
              >
                <CheckCircle className="w-4 h-4 mr-2" /> Approve
              </Button>
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
};

export default CashierCard;
