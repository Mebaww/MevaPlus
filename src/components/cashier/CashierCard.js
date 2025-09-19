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
import { CheckCircle, XCircle, InfoIcon } from "lucide-react";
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
  // Handle empty state gracefully
  if (!pendingOrders || pendingOrders.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <p className="text-sm">🎉 No pending orders at the moment.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 auto-rows-max">
      {pendingOrders.map((order) => {
        // Determine if the order is an add-on request by checking if any item is a zero-price item with add-ons.
        const isAddOnRequest = order.items.some(
          (item) => item.addOns.length > 0 && item.basePrice === 0
        );

        return (
          <Card
            key={order.id}
            className="border hover:shadow-lg transition-shadow duration-200 rounded-2xl"
          >
            <CardHeader>
              <CardTitle className="flex justify-between items-center text-base">
                <span className="font-semibold text-card-foreground">
                  Order #{order.id}
                </span>
                <div className="flex items-center gap-2">
                  {isAddOnRequest && (
                    <Badge
                      variant="secondary"
                      className="bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 capitalize text-xs px-2 py-1"
                    >
                      <InfoIcon className="h-3 w-3 mr-1" />
                      Add-On Request
                    </Badge>
                  )}
                  <Badge variant="outline" className="capitalize text-xs px-2 py-1">
                    {order.type}
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-2">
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
                      <span>
                        {item.totalPrice.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}{" "}
                        Birr
                      </span>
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
                  <span className="font-semibold">Taken by:</span> {order.user.name}
                </p>
              )}
            </CardContent>
            <CardFooter className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <span className="font-bold text-base text-popover-foreground">
                Total:{" "}
                {order.total.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}{" "}
                Birr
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
                      <AlertDialogCancel>Go Back</AlertDialogCancel>
                      <AlertDialogAction
                        className={" bg-destructive dark:bg-destructive"}
                        onClick={() => onCancel(order.id)}
                      >
                        Confirm
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button
                  onClick={() => onApprove(order.id)}
                  className="flex-1 sm:flex-none"
                >
                  <CheckCircle className="w-4 h-4 mr-1" /> Approve
                </Button>
              </div>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
};

export default CashierCard;