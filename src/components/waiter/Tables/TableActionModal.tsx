"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Check, Plus, Utensils, Eye, Trash2, CreditCard } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import AddOnModal from "../../shared/Cart/addOnModal";
import ViewOrderDialog from "./ViewOrderDialog";
import { useCartStore } from "@/lib/store/cart";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { AddOnItem } from "@/types/cart";
import { Dish, OrderSummary, PaymentType, RestaurantSettingsSummary, VisitSummary } from "@/types/pos";

export interface TableActionDialogProps {
  open: boolean;
  onClose: () => void;
  tableId: number;
  tableName: string;
  settings?: RestaurantSettingsSummary;
  visits?: VisitSummary[];
  visitIds?: number[];
  dishes?: Dish[];
  onVisitClosed?: (closedVisitId: number) => void;
}

export default function TableActionDialog({
  open,
  onClose,
  tableId,
  tableName,
  settings,
  visits = [],
  onVisitClosed,
}: TableActionDialogProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  const assigntable = useCartStore((s) => s.assignTable);
  const [selectedVisit, setSelectedVisit] = useState<VisitSummary | null>(null);
  const [loading, setLoading] = useState(false);

  // Dialog states
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [paymentType, setPaymentType] = useState<PaymentType>("cash");

  const isMounted = useRef(true);

  // Define role-based permissions
  const userRole = session?.user?.role;
  const canManageTable = useMemo(
    () => userRole === "owner" || userRole === "manager" || userRole === "cashier",
    [userRole]
  );

  // Waiter-specific permissions based on settings
  const canWaiterMarkPaid =
    userRole === "waiter" && settings?.waiterCanMarkVisitAsPaid === true;

  // Final computed permissions
  const canMarkAsPaid = canManageTable || canWaiterMarkPaid;
  const canReleaseTable = canManageTable || userRole === "waiter";

  // Auto-select the only visit if just one exists
  useEffect(() => {
    if (visits.length === 1 && !selectedVisit) {
      setSelectedVisit(visits[0]);
    }
  }, [visits, selectedVisit]);

  const visitOrders = useMemo(() => selectedVisit?.orders || [], [selectedVisit]);

  // Gather add-ons for AddOnModal
  const allAvailableAddOns = useMemo<AddOnItem[]>(() => {
    if (!selectedVisit) return [];
    const map = new Map<number | string, AddOnItem>();
    selectedVisit.orders.forEach((order) => {
      order.items.forEach((item) => {
        item.addOns?.forEach((addOn) => {
          if (addOn.addOnId && !map.has(addOn.addOnId)) {
            map.set(addOn.addOnId, {
              id: addOn.addOnId,
              name: addOn.name || "Add-on",
              price: addOn.price || 0,
              quantity: addOn.quantity || 1,
            });
          }
        });
      });
    });
    return Array.from(map.values());
  }, [selectedVisit]);

  const initialSelectedAddOns = useMemo(() => {
    if (!selectedVisit) return {};
    const selected: Record<string | number, number> = {};
    selectedVisit.orders.forEach((order) => {
      order.items.forEach((item) => {
        item.addOns?.forEach(({ addOnId, quantity }) => {
          if (addOnId) {
            selected[addOnId] = (selected[addOnId] || 0) + quantity;
          }
        });
      });
    });
    return selected;
  }, [selectedVisit]);

  const placeholderDishId = useMemo(() => {
    for (const order of selectedVisit?.orders || []) {
      if (order.items?.length && order.items[0].dishId) return order.items[0].dishId;
    }
    return null;
  }, [selectedVisit]);

  // Assign new order
  const handleAssignNewOrder = () => {
    router.push("/waiter");
    assigntable({ id: tableId, name: tableName });
  };

  // Mark visit as paid
  const handleMarkAsPaid = async (paymentTypeValue: PaymentType, verificationId?: number | string | null) => {
    if (!selectedVisit) return;
    setLoading(true);
    try {
      const response = await axios.patch(
        `/api/order/approve/cashier/${selectedVisit.id}`,
        { paymentType: paymentTypeValue, verificationId }
      );
      const data = unwrapApiData(response.data) as { visit: VisitSummary };
      setSelectedVisit(data.visit);
      if (socket && isConnected) {
        socket.emit("visit-paid", { visit: data.visit, room: restaurantId });
      }
      toast.success(`Visit marked as paid (${paymentTypeValue}) successfully!`);
      setShowPaymentDialog(false);
    } catch (err) {
      console.error("Mark as paid failed", err);
      toast.error(getApiErrorMessage(err, "Failed to mark visit as paid"));
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  // Cancel order (from cancel dialog)
  const handleCancelOrder = async (orderId: number) => {
    const order = visitOrders.find((o) => o.id === orderId);

    // Check if order is already being prepared
    if (order && ["preparing", "ready", "served"].includes(order.status)) {
      toast.error("Order is already being prepared and cannot be canceled");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post("/api/order/cancel", { orderId });
      const updatedOrder = unwrapApiData(response.data) as OrderSummary;

      // Emit as order-status-update with cancelled status
      if (socket && isConnected) {
        socket.emit("order-status-update", {
          order: { ...updatedOrder, status: "cancelled" },
          room: restaurantId,
        });
      }

      toast.success(`Order #${updatedOrder.id} canceled.`);

      // Manually update selectedVisit's orders
      setSelectedVisit((prev) =>
        prev
          ? {
              ...prev,
              orders: prev.orders.map((o) =>
                o.id === orderId ? { ...o, status: "cancelled" as const } : o
              ),
            }
          : null
      );

      // Close the cancel dialog if all remaining active orders are cancelled
      const remainingActiveOrders = visitOrders.filter(
        (o) => o.id !== orderId && o.status !== "cancelled"
      );
      if (remainingActiveOrders.length === 0) {
        setShowCancelDialog(false);
      }
    } catch (err) {
      console.error("Cancel failed", err);
      toast.error(getApiErrorMessage(err, "Cancel failed"));
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  // Release table
  const handleReleaseTable = async () => {
    if (!selectedVisit) return;

    // Tables can only be released after payment is completed
    if (selectedVisit.status !== "paid") {
      toast.error("You can only release a table after payment is completed.");
      return;
    }

    setLoading(true);
    try {
      await axios.post("/api/order/complete", {
        visitId: selectedVisit.id,
      });
      if (socket && isConnected) {
        socket.emit("visit-closed", { visit: selectedVisit, room: restaurantId });
      }
      toast.success("Table released successfully!");
      onVisitClosed?.(selectedVisit.id);
      onClose();
    } catch (err) {
      console.error("Release table failed", err);
      toast.error(getApiErrorMessage(err, "Failed to release table"));
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  const handlePaymentConfirm = () => handleMarkAsPaid(paymentType);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setSelectedVisit(null);
      setShowAddOnModal(false);
      setShowViewOrder(false);
      setShowCancelDialog(false);
      setShowPaymentDialog(false);
      setPaymentType("cash");
      setLoading(false);
    }
  }, [open]);

  useEffect(() => () => {
    isMounted.current = false;
  }, []);

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Manage Table {tableName}</DialogTitle>
          </DialogHeader>

          {/* Visit selection */}
          <div className="mb-3">
            {visits.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active visits.</p>
            ) : (
              <select
                className="w-full rounded-xl px-2 py-3 bg-card border"
                value={selectedVisit?.id || ""}
                onChange={(e) => {
                  const v = visits.find((v) => v.id === +e.target.value);
                  setSelectedVisit(v || null);
                }}
              >
                <option value="" disabled>
                  -- Select Visit --
                </option>
                {visits.map((v) => (
                  <option key={v.id} value={v.id}>
                    Visit #{v.id} - {v.status} - {v.orders.length} orders
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Actions */}
          {selectedVisit && (
            <div className="grid grid-cols-2 gap-3">
              <ActionButton
                label="New Order"
                icon={<Plus />}
                onClick={handleAssignNewOrder}
                disabled={loading}
                className="bg-primary hover:bg-primary/90"
              />
              <ActionButton
                label="Add-ons"
                icon={<Utensils />}
                onClick={() => setShowAddOnModal(true)}
                disabled={
                  loading ||
                  visitOrders.length === 0 ||
                  allAvailableAddOns.length === 0
                }
                className="bg-yellow-500 hover:bg-yellow-600"
              />

              {/* Mark as Paid */}
              {canMarkAsPaid && selectedVisit.status !== "paid" && (
                <ActionButton
                  label="Mark as Paid"
                  icon={<CreditCard />}
                  onClick={() => setShowPaymentDialog(true)}
                  disabled={loading || visitOrders.length === 0}
                  className="bg-blue-600 hover:bg-blue-700"
                />
              )}

              {/* Release Table (waiters allowed, but only if paid) */}
              {canReleaseTable && (
                <ActionButton
                  label="Release Table"
                  icon={<Check />}
                  onClick={handleReleaseTable}
                  disabled={loading || visitOrders.length === 0}
                  className="bg-green-600 hover:bg-green-700"
                />
              )}

              <ActionButton
                label="Cancel Orders"
                icon={<Trash2 />}
                onClick={() => setShowCancelDialog(true)}
                disabled={loading || visitOrders.length === 0}
                className="bg-red-600 hover:bg-red-700"
              />
              <Button
                variant="outline"
                onClick={() => setShowViewOrder(true)}
                className="col-span-2 flex items-center justify-center gap-2 mt-1 py-2.5 rounded-xl text-sm"
              >
                <Eye size={16} /> View Orders
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add-on Modal */}
      {showAddOnModal && selectedVisit && (
        <AddOnModal
          visitId={selectedVisit.id}
          placeholderDishId={placeholderDishId}
          allAvailableAddOns={allAvailableAddOns}
          initialSelectedAddOns={initialSelectedAddOns}
          onClose={() => setShowAddOnModal(false)}
        />
      )}

      {/* View Orders */}
      <ViewOrderDialog
        open={showViewOrder}
        onClose={() => setShowViewOrder(false)}
        visit={selectedVisit}
      />

      {/* Payment Dialog */}
      <AlertDialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Complete Payment</AlertDialogTitle>
            <AlertDialogDescription>
              Choose a payment method to complete this visit.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="mt-4">
            <Select value={paymentType} onValueChange={(val: string) => setPaymentType(val as PaymentType)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select payment method" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="mobile_money">Mobile Money</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel disabled={loading}>Go Back</AlertDialogCancel>
            <AlertDialogAction onClick={handlePaymentConfirm} disabled={loading}>
              {loading ? "Processing..." : "Confirm Payment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel Orders Dialog */}
      {showCancelDialog && selectedVisit && (
        <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                Cancel Orders - Visit #{selectedVisit.id}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2 max-h-[70vh] overflow-y-auto">
              {visitOrders
                .filter((o) => o.status !== "cancelled" && o.status !== "completed")
                .map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between border p-2 rounded-md"
                  >
                    <div>
                      <div className="text-sm font-medium">
                        Order:
                        <br />
                        {order.items.map((item, i) => (
                          <span key={i}>
                            {item.dish?.name || item.name}
                            <br />
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-gray-500 capitalize">
                        {order.status} • {order.items.length} items
                        {["preparing", "ready", "served"].includes(order.status) && (
                          <span className="text-orange-600 ml-1">
                            (Being prepared)
                          </span>
                        )}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleCancelOrder(order.id)}
                      disabled={
                        loading ||
                        [
                          "preparing",
                          "ready",
                          "served",
                          "completed",
                          "cancelled",
                        ].includes(order.status)
                      }
                    >
                      {["preparing", "ready", "served"].includes(order.status)
                        ? "Cannot Cancel"
                        : "Cancel"}
                    </Button>
                  </div>
                ))}
              {visitOrders.filter((o) => o.status !== "cancelled" && o.status !== "completed").length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-4">
                  No active orders to cancel.
                </p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

interface ActionButtonProps {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

function ActionButton({ label, icon, onClick, disabled, className }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center p-3 text-white rounded-xl disabled:opacity-50 transition-colors ${className}`}
    >
      {icon}
      <span className="text-sm mt-1">{label}</span>
    </button>
  );
}
