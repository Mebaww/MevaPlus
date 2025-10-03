"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check, Plus, Utensils, Eye, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import AddOnModal from "../../shared/Cart/addOnModal";
import ViewOrderDialog from "./ViewOrderDialog";
import { useCartStore } from "@/lib/store/cart";

export default function TableActionDialog({
  open,
  onClose,
  tableId,
  tableName,
  visits = [],
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);
  const assigntable = useCartStore((s) => s.assignTable);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [loading, setLoading] = useState(false);

  // Dialog state
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const isMounted = useRef(true);

  // Auto-select the first visit if only one exists
  useEffect(() => {
    if (visits.length === 1 && !selectedVisit) {
      setSelectedVisit(visits[0]);
    }
  }, [visits, selectedVisit]);

  // Orders inside selected visit
  const visitOrders = useMemo(
    () => selectedVisit?.orders || [],
    [selectedVisit]
  );

  // Collect all unique AVAILABLE add-ons from all dishes in the visit's orders
  const allAvailableAddOns = useMemo(() => {
    if (!selectedVisit) return [];
    const uniqueAddOnMap = new Map();

    selectedVisit.orders.forEach((order) => {
      order.items.forEach((item) => {
        // Iterate through the dish's *available* add-ons
        item.dish?.addOns?.forEach((dishAddOn) => {
          const addOn = dishAddOn.addOn;
          if (!uniqueAddOnMap.has(addOn.id)) {
            uniqueAddOnMap.set(addOn.id, addOn);
          }
        });
      });
    });

    return Array.from(uniqueAddOnMap.values());
  }, [selectedVisit]);

  //  Collect all CURRENTLY SELECTED add-ons and their total quantities from the visit's order items
  const initialSelectedAddOns = useMemo(() => {
    if (!selectedVisit) return {};
    const selectedAddOns = {};

    selectedVisit.orders.forEach((order) => {
      order.items.forEach((item) => {
        item.addOns?.forEach((selectedAddOn) => {
          const addOnId = selectedAddOn.addOnId;
          const quantity = selectedAddOn.quantity;
          // Sum up quantities if the same add-on is selected for multiple items/orders
          selectedAddOns[addOnId] = (selectedAddOns[addOnId] || 0) + quantity;
        });
      });
    });

    return selectedAddOns;
  }, [selectedVisit]);

  //  Find a valid dishId to use as a placeholder for the new add-ons order item (required by Prisma)
  const placeholderDishId = useMemo(() => {
    if (!selectedVisit) return null;

    // Iterate through all orders and their items to find the first valid dishId
    for (const order of selectedVisit.orders) {
      // Ensure the items are present and have a dish object (as needed for initial load)
      if (order.items && order.items.length > 0) {
        // Return the dishId of the very first item found
        return order.items[0].dishId;
      }
    }
    return null; // Return null if no orders or items exist
  }, [selectedVisit]);

  const canOverrideStatus = ["owner", "manager", "cashier"].includes(
    session?.user?.role
  );

  // 🔹 Assign new order
  const handleAssignNewOrder = () => {
    router.push("/waiter");
    assigntable({ id: tableId, name: tableName });
  };

  // 🔹 Cancel order (from cancel dialog) - ALIGNED WITH TableGridClient
  const handleCancelOrder = async (orderId) => {
    const order = visitOrders.find((o) => o.id === orderId);

    // Check if order is already being prepared
    if (order && ["preparing", "ready", "served"].includes(order.status)) {
      toast.error("Order is already being prepared and cannot be canceled");
      return;
    }

    setLoading(true);
    try {
      const { data: updatedOrder } = await axios.post("/api/order/cancel", {
        orderId,
      });

      // ALIGNED: Emit as order-status-update with cancelled status (what TableGridClient listens for)
      if (socket && isConnected) {
        socket.emit("order-status-update", {
          order: { ...updatedOrder, status: "cancelled" },
          room: restaurantId,
        });
      }

      toast.success(`Order #${updatedOrder.id} canceled.`);
      setShowCancelDialog(false);
      
      // Close the main dialog if all orders are cancelled
      const remainingOrders = visitOrders.filter(o => o.id !== orderId);
      if (remainingOrders.length === 0) {
        onClose();
      }
    } catch (err) {
      console.error("Cancel failed", err);
      toast.error(err?.response?.data?.error || "Cancel failed");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  // 🔹 Release table - ALIGNED WITH TableGridClient
  const handleReleaseTable = async () => {
    if (!selectedVisit) return;
    setLoading(true);
    try {
      // Check if visit is paid (unless user can override)
      if (selectedVisit.status !== "paid") {
        toast.error("Visit must be marked as paid before releasing table");
        return;
      }

      // Use the order/complete API to handle both order completion and visit closing
      const { data } = await axios.post("/api/order/complete", {
        visitId: selectedVisit.id,
      });

      // ALIGNED: Emit visit-closed with visitId (what TableGridClient listens for)
      if (socket && isConnected) {
        socket.emit("visit-closed", {
          visitId: selectedVisit.id, // TableGridClient expects visitId
          room: restaurantId,
        });
      }
      
      toast.success("Table released successfully!");
      onClose();
    } catch (err) {
      console.error("Release table failed", err);
      toast.error(err?.response?.data?.error || "Failed to release table");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  // Reset state on close
  useEffect(() => {
    if (!open) {
      setSelectedVisit(null);
      setShowAddOnModal(false);
      setShowViewOrder(false);
      setShowCancelDialog(false);
      setLoading(false);
    }
  }, [open]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Manage Table {tableName}</DialogTitle>
          </DialogHeader>

          {/* Select Visit - Only show if multiple visits */}
          <div className="mb-3">
            {visits.length === 0 ? (
              <p className="text-sm text-gray-500">No active visits.</p>
            ) : visits.length === 1 ? (
              <div className="text-sm p-2 bg-sidebar-accent rounded-lg">
                <p className="text-foreground capitalize">
                  {visits[0].status} • {visits[0].orders.length} orders
                </p>
              </div>
            ) : (
              <select
                className="w-full rounded-xl px-2 py-3 bg-card border"
                value={selectedVisit?.id || ""}
                onChange={(e) => {
                  const v = visits.find(
                    (v) => v.id === parseInt(e.target.value)
                  );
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
              <ActionButton
                label="Release Table"
                icon={<Check />}
                onClick={handleReleaseTable}
                disabled={loading || visitOrders.length === 0}
                className="bg-green-600 hover:bg-green-700"
              />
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

      {/* Add-on Modal (visit-level) */}
      {showAddOnModal && selectedVisit && (
        <AddOnModal
          visitId={selectedVisit.id}
          placeholderDishId={placeholderDishId}
          allAvailableAddOns={allAvailableAddOns}
          initialSelectedAddOns={initialSelectedAddOns}
          onClose={() => setShowAddOnModal(false)}
        />
      )}

      {/* View Orders Dialog - Fixed with proper open/close handling */}
      <ViewOrderDialog
        open={showViewOrder}
        onClose={() => setShowViewOrder(false)}
        visit={selectedVisit}
      />

      {/* Cancel Orders Dialog */}
      {showCancelDialog && selectedVisit && (
        <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                Cancel Orders - Visit #{selectedVisit.id}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              {visitOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between border p-2 rounded-md"
                >
                  <div>
                    <p className="text-sm font-medium">
                      Order:
                      <br />
                      {order.items.map((item, i) => (
                        <span key={i}>
                          {item.name}
                          <br />
                        </span>
                      ))}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">
                      {order.status} • {order.items.length} items
                      {["preparing", "ready", "served"].includes(
                        order.status
                      ) && (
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
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function ActionButton({ label, icon, onClick, disabled, className }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center p-3 text-white rounded-xl disabled:opacity-50 transition-colors ${className}`}
    >
      {icon}
      <span className="text-sm mt-1">{label}</span>
    </button>
  );
}