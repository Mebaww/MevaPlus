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
import PaymentDialog from "./PaymentDialog";
import { PaymentType, VisitSummary } from "@/types/pos";

export interface CashierCardProps {
  visits?: VisitSummary[];
  onApproveVisit: (
    visit: VisitSummary,
    paymentType: PaymentType,
    verificationId?: number | string | null
  ) => void;
  onCancelOrder?: (orderId: number, status: string, visitId: number) => void;
}

export const CashierCard: React.FC<CashierCardProps> = ({
  visits,
  onApproveVisit,
}) => {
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
        const totalAmount = (visit.orders || []).reduce(
          (sum, order) => sum + (order.total || 0),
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
                  {visit.table?.name || "Delivery"}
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

                      {item.modifierSelections && item.modifierSelections.length > 0 && (
                        <p className="text-xs text-muted-foreground ml-2 mt-1">
                          <span className="font-medium">Modifiers:</span>{" "}
                          {item.modifierSelections
                            .map((ms) => ms.modifierOption?.name)
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                      {item.addOns && item.addOns.length > 0 && (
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
              {visit.orders && visit.orders.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold">Server:</span>{" "}
                  {visit.orders[0]?.user?.name}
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
                {/* Approve */}
                <PaymentDialog
                  triggerLabel="Mark as Paid"
                  onConfirm={(paymentType: PaymentType, verificationId?: number | string | null) =>
                    onApproveVisit(visit, paymentType, verificationId)
                  }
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
