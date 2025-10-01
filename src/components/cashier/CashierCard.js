"use client";

import React, { useState } from "react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import PaymentDialog from "./PaymentDialog";

const CashierCard = ({ visits, onApproveVisit, onCancelVisit }) => {
 

  if (!visits || visits.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <p className="text-sm">
          🎉 No active visits requiring billing at the moment.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 auto-rows-max">
      {visits.map((visit) => {
        const totalAmount = visit.orders.reduce(
          (sum, order) => sum + order.total,
          0
        );

        return (
          <Card
            key={visit.id}
            className="border hover:shadow-lg transition-shadow duration-200 rounded-2xl"
          >
            <CardHeader>
              <CardTitle className="flex justify-between items-center text-lg">
                <span className="font-semibold text-popover-foreground">
                  {visit.table?.name || "Walk-in"}
                </span>
                <Badge variant="outline" className="capitalize text-xs px-2 py-1">
                  {visit.status}
                </Badge>
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-3">
              <ul className="space-y-2">
                {visit.orders?.map((order) =>
                  order.items?.map((item, idx) => (
                    <li
                      key={`order-${order.id}-item-${idx}`}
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
                  ))
                )}
              </ul>
              {visit.orders && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold">Server:</span>{" "}
                  {visit.orders[0].user.name}
                </p>
              )}
            </CardContent>

            <CardFooter className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <span className="font-bold text-base text-popover-foreground">
                Total:{" "}
                {totalAmount.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                })}{" "}
                Birr
              </span>
              <div className="flex gap-2 w-full sm:w-auto">
                {/* Cancel */}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      className="flex-1 sm:flex-none"
                    >
                      <XCircle className="w-4 h-4 mr-1" /> Cancel
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel Visit</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to cancel this entire visit? This
                        will cancel all associated orders.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Go Back</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive dark:bg-destructive"
                        onClick={() => onCancelVisit(visit.id)}
                      >
                        Confirm
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                {/* Approve */}
              <PaymentDialog
                triggerLabel="Mark as Paid"
                onConfirm={(paymentType) => onApproveVisit(visit, paymentType)}
              />
              </div>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
};

export default CashierCard;
