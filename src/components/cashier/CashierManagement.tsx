"use client";

import React, { useState, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import toast from "react-hot-toast";
import PaymentDialog from "./PaymentDialog";
import { CheckCircle } from "lucide-react";
import { OrderStatus, PaymentType, VisitSummary } from "@/types/pos";

// --- Define all possible statuses ---
const ORDER_STATUSES: OrderStatus[] = ["ordered", "preparing", "ready", "served", "cancelled"];

export interface CashierManagementCardProps {
  visits?: VisitSummary[];
  onUpdateStatus: (orderId: number, newStatus: string, visitId: number) => Promise<void> | void;
  onMarkAsPaid: (
    visit: VisitSummary,
    paymentType: PaymentType,
    verificationId?: number | string | null
  ) => Promise<void> | void;
  onReleaseTable: (visit: VisitSummary) => Promise<void> | void;
}

export default function CashierManagementCard({
  visits = [],
  onUpdateStatus,
  onMarkAsPaid,
  onReleaseTable,
}: CashierManagementCardProps) {
  const [loadingOrders, setLoadingOrders] = useState<Record<number, boolean>>({});
  const [localOrders, setLocalOrders] = useState<Record<number, string>>({});

  // Initialize local orders state when visits change
  useEffect(() => {
    const ordersMap: Record<number, string> = {};
    visits.forEach((visit) => {
      visit.orders?.forEach((order) => {
        ordersMap[order.id] = order.status;
      });
    });
    setLocalOrders(ordersMap);
  }, [visits]);

  const handleStatusChange = async (orderId: number, newStatus: string, visitId: number) => {
    // Update local state immediately for responsive UI
    setLocalOrders((prev) => ({
      ...prev,
      [orderId]: newStatus,
    }));

    setLoadingOrders((prev) => ({ ...prev, [orderId]: true }));
    try {
      await onUpdateStatus(orderId, newStatus, visitId);
    } catch (err) {
      console.error("Update failed", err);
      toast.error("Failed to update order status");

      // Revert local state on error
      const originalOrder = visits
        .flatMap((v) => v.orders || [])
        .find((o) => o.id === orderId);
      if (originalOrder) {
        setLocalOrders((prev) => ({
          ...prev,
          [orderId]: originalOrder.status,
        }));
      }
    } finally {
      setLoadingOrders((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  // Filter out cancelled orders from display
  const getFilteredOrders = (visit: VisitSummary) => {
    return (visit.orders ?? []).filter(
      (order) => (localOrders[order.id] || order.status) !== "cancelled"
    );
  };

  // Calculate totals excluding cancelled orders
  const calculateTotals = (visit: VisitSummary) => {
    const filteredOrders = getFilteredOrders(visit);

    const totalAmount = filteredOrders.reduce(
      (sum, o) => sum + (o.total || 0),
      0
    );
    const totalGuests =
      filteredOrders.length > 0
        ? Math.max(...filteredOrders.map((o) => o.guests || 1))
        : 0;

    return { totalAmount, totalGuests, filteredOrders };
  };

  // If no visits yet
  if (!visits || visits.length === 0) {
    return (
      <p className="text-muted-foreground text-center py-8">
        No ongoing orders.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      {visits.map((visit) => {
        const { totalAmount, totalGuests, filteredOrders } =
          calculateTotals(visit);

        // Don't render visits with no active orders
        if (filteredOrders.length === 0) {
          return null;
        }

        return (
          <div
            key={visit.id}
            className="border rounded-xl shadow-sm bg-card overflow-hidden"
          >
            {/* --- Visit Header --- */}
            <div className="flex flex-wrap justify-between items-center px-4 py-2 bg-muted/40 border-b">
              <div className="flex gap-4 text-sm font-medium">
                <Badge variant={"outline"}>
                  {visit.table?.name || "Delivery"}
                </Badge>

                <span>
                  Total:{" "}
                  <span className="font-bold">
                    {totalAmount.toLocaleString()} ETB
                  </span>
                </span>
              </div>
              <Badge variant="outline" className="capitalize">
                Visit: {visit.status}
              </Badge>
            </div>

            {/* --- Main Grid: Info | Orders | Actions --- */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-4">
              {/* Left: Visit info */}
              <div className="space-y-3">
                <div className="text-sm font-medium">
                  Taken by:{" "}
                  <span className="font-semibold">
                    {filteredOrders[0]?.user?.name || "Unknown"}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Started{" "}
                  {visit.startedAt &&
                    formatDistanceToNow(new Date(visit.startedAt), {
                      addSuffix: true,
                    })}
                </div>
              </div>

              {/* Middle: Orders & Items */}
              <div className="space-y-4 text-sm overflow-auto max-h-56 pr-2 border-l pl-4">
                {filteredOrders.map((order) => (
                  <div
                    key={order.id}
                    className="pb-2 border-b last:border-0 space-y-2"
                  >
                    {/* Order header */}
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">Order #{order.id}</span>
                      <div className="flex gap-2 items-center">
                        <Badge
                          variant="secondary"
                          className="capitalize text-xs"
                        >
                          {localOrders[order.id] || order.status}
                        </Badge>
                        <Select
                          value={localOrders[order.id] || order.status}
                          disabled={loadingOrders[order.id]}
                          onValueChange={(val: string) =>
                            handleStatusChange(order.id, val, visit.id)
                          }
                        >
                          <SelectTrigger className="h-7 w-[120px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ORDER_STATUSES.map((status) => (
                              <SelectItem
                                key={status}
                                value={status}
                                className="capitalize"
                              >
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Order items */}
                    <div className="mt-1 space-y-1">
                      {order.items?.map((item) => (
                        <div key={item.id} className="pl-2">
                          <div className="font-medium">
                            {item.name} × {item.quantity} :{" "}
                            {item.totalPrice.toLocaleString()} birr
                          </div>
                          {item.note && (
                            <div className="text-xs text-yellow-700">
                              📝 {item.note}
                            </div>
                          )}
                          {((item.modifierSelections && item.modifierSelections.length > 0) ||
                            (item.addOns && item.addOns.length > 0)) && (
                            <div className="text-xs text-muted-foreground mt-1">
                              {item.modifierSelections && item.modifierSelections.length > 0 && (
                                <div>
                                  <span className="font-semibold">Mods:</span>{" "}
                                  {item.modifierSelections
                                    .map((m) => m?.modifierOption?.name)
                                    .filter(Boolean)
                                    .join(", ")}
                                </div>
                              )}
                              {item.addOns && item.addOns.length > 0 && (
                                <div>
                                  <span className="font-semibold">Add-ons:</span>
                                  <ul className="ml-4 list-disc">
                                    {item.addOns.map((a) => (
                                      <li key={a.id}>
                                        {a.name} × {a.quantity}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right: Guests, Total & Release */}
              <div className="flex flex-col justify-center text-sm gap-2">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <span className="font-medium">Guests:</span>{" "}
                    <span>{totalGuests}</span>
                  </div>
                  <div>
                    <span className="font-medium">Total:</span>{" "}
                    <span className="font-bold">
                      {totalAmount.toLocaleString()} ETB
                    </span>
                  </div>
                </div>
                {visit.status === "active" || visit.status === "billing" ? (
                  <PaymentDialog
                    triggerLabel="Mark as Paid"
                    onConfirm={(paymentType: PaymentType, verificationId?: number | string | null) =>
                      onMarkAsPaid(visit, paymentType, verificationId)
                    }
                  />
                ) : visit.status === "paid" && visit.type === "delivery" ? (
                  <Button
                    variant="outline"
                    onClick={() => onReleaseTable(visit)}
                  >
                    <CheckCircle />
                    Complete
                  </Button>
                ) : visit.status === "paid" ? (
                  <Button
                    variant="outline"
                    onClick={() => onReleaseTable(visit)}
                  >
                    Release Table
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
