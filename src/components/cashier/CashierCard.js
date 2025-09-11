"use client";

import React from "react";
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
import { toast } from "react-hot-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { AlertDialogTrigger } from "@radix-ui/react-alert-dialog";

const CashierCard = ({ pendingOrders, onApprove, onCancel }) => {
  if (!pendingOrders || pendingOrders.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <p className="text-sm">🎉 No pending orders at the moment.</p>
      </div>
    );
  }

  const handleApproveClick = (id) => {
    onApprove(id);
  };

  const handleCancelClick = (id) => {
    onCancel(id);
  };

  return (
    <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 auto-rows-max">
      {pendingOrders.map((order) => (
        <Card
          key={order.id}
          className="border hover:shadow-lg transition-shadow duration-200 rounded-2xl"
        >
          <CardHeader>
            <CardTitle className="flex justify-between items-center text-base">
              <span className="font-semibold text-card-foreground">
                Order #{order.id}
              </span>
              <Badge variant="outline" className="capitalize text-xs px-2 py-1">
                {order.type}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ul className="space-y-2">
              {/* Use item.id or a combination if not available */}
              {order.items?.map((item, index) => (
                <li
                  key={item.id || `${order.id}-${index}`}
                  className="text-sm border-b pb-2 last:border-none"
                >
                  <div className="flex justify-between font-medium text-card-foreground">
                    <span>
                      <span className="font-bold">{item.quantity}x</span>{" "}
                      {item.name}
                    </span>
                    <span>{item.totalPrice} Birr</span>
                  </div>
                  {item.modifierSelections?.length > 0 && (
                    <p className="text-xs text-muted-foreground ml-2 mt-1">
                      <span className="font-medium">Modifiers:</span>{" "}
                      {item.modifierSelections
                        .map((ms) => ms.modifierOption?.name)
                        .join(", ")}
                    </p>
                  )}
                  {item.addOns?.length > 0 && (
                    <p className="text-xs text-muted-foreground ml-2 mt-1">
                      <span className="font-medium">Add-ons:</span>{" "}
                      {item.addOns
                        .map((addOn) => `${addOn.name} (${addOn.quantity})`)
                        .join(", ")}
                    </p>
                  )}
                  {item.note && (
                    <p className="text-xs italic text-muted-foreground ml-2 mt-1">
                      Note: {item.note}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {order.table && (
              <p className="text-sm">
                <span className="font-bold">Table:</span> {order.table.name}
              </p>
            )}
            {order.user && (
              <p className="text-xs text-muted-foreground">
                <span className="font-semibold">User:</span> {order.user.name} (
                {order.user.personalPhone})
              </p>
            )}
          </CardContent>
          <CardFooter className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
            <span className="font-bold text-base text-popover-foreground">
              Total: {order.total} Birr
            </span>
            <div className="flex gap-2 w-full sm:w-auto">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" className="flex-1 sm:flex-none">
                    <XCircle className="w-4 h-4 mr-1" /> Cancel
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancel Order</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to cancel this order?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className={' bg-destructive dark:bg-destructive'}
                      onClick={() => handleCancelClick(order.id)}
                    >
                     Confirm
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button
                onClick={() => handleApproveClick(order.id)}
                className="flex-1 sm:flex-none"
              >
                <CheckCircle className="w-4 h-4 mr-1" /> Approve
              </Button>
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
};

//

export default CashierCard;
