"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Check, Plus, AlertCircle, Utensils, Eye } from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";
import AddOnModal from "../../shared/Cart/addOnModal";
import ViewOrderDialog from "./ViewOrderDialog";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { useOfflineCartStore } from "@/lib/store/offlineCart";

export default function TableActionDialog({
  open,
  onClose,
  tableId,
  tableName,
  visits = [],
}) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);
  const ordersQueue = useOfflineCartStore((s) => s.ordersQueue);
  const syncOrders = useOfflineCartStore((s) => s.syncAllPendingOrders);
  const updateOrderStatus = useOfflineCartStore((s) => s.updateOrderStatus);

  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  
  const isMounted = useRef(true);

  const getOrderKey = useCallback((order) => {
    return order.id ? `online-${order.id}` : `offline-${order.offlineId}`;
  }, []);

  const allOrders = useMemo(() => {
    const onlineOrders = visits.flatMap((v) => v.orders || []);
    const offlineOrders = (ordersQueue ?? []).filter((o) => o.tableId === tableId);
    return [...onlineOrders, ...offlineOrders];
  }, [visits, ordersQueue, tableId]);

  const uniqueAllOrders = useMemo(() => {
    const seenKeys = new Set();
    return allOrders.filter((order) => {
      const key = getOrderKey(order);
      if (seenKeys.has(key)) {
        return false;
      }
      seenKeys.add(key);
      return true;
    });
  }, [allOrders, getOrderKey]);

  const findOrderByKey = useCallback(
    (key) => {
      const delimiterIndex = key.indexOf("-");
      if (delimiterIndex === -1) return null;

      const type = key.substring(0, delimiterIndex);
      const id = key.substring(delimiterIndex + 1);

      if (type === "online") {
        return allOrders.find((o) => o.id === parseInt(id, 10));
      } else if (type === "offline") {
        return allOrders.find((o) => o.offlineId === id);
      }
      return null;
    },
    [allOrders]
  );

  const handleAssignNewOrder = () => {
    assignTable({ id: tableId, name: tableName });
    router.push("/waiter");
  };

  const handleAddOn = () => {
    if (!selectedOrder) {
      toast.error("Please select an order first.");
      return;
    }
    setShowAddOnModal(true);
  };

  const handleConfirm = async () => {
    if (!confirmAction || !selectedOrder) return;
    setLoading(true);

    try {
      const updatedStatus =
        confirmAction === "complete" ? "completed" : "canceled";
      
      if (selectedOrder.offlineId) {
        await updateOrderStatus(selectedOrder.offlineId, updatedStatus);
        if (isMounted.current) {
          toast.success(
            `Offline order marked as ${updatedStatus}. It will sync when online.`
          );
        }
      } else {
        const endpoint =
          confirmAction === "complete"
            ? "/api/order/complete"
            : "/api/order/cancel";
        const { data: updatedOrder } = await axios.post(endpoint, {
          orderId: selectedOrder.id,
        });

        if (socket && isConnected && isMounted.current) {
          socket.emit("order-status-update", {
            order: updatedOrder,
            room: restaurantId,
          });
        }
      }

      if (isMounted.current) {
        onClose();
      }
    } catch (err) {
      console.error(`${confirmAction} failed`, err);
      if (isMounted.current) {
        toast.error("Action failed. Please try again.");
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
        setConfirmAction(null);
      }
    }
  };

  const handleCancelConfirm = useCallback(() => {
    if (isMounted.current) {
      setConfirmAction(null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    
    return () => {
      isMounted.current = false;
      if (socket) {
        socket.off("order-status-update");
      }
    };
  }, [socket]);

  useEffect(() => {
    if (!open && isMounted.current) {
      setSelectedOrder(null);
      setShowAddOnModal(false);
      setShowViewOrder(false);
      setLoading(false);
      setConfirmAction(null);
    }
  }, [open]);

  const allowedRolesForOverride = ["owner", "manager", "cashier"];
  const canOverrideStatus = allowedRolesForOverride.includes(
    session?.user?.role
  );

  const isCompleteButtonDisabled =
    !selectedOrder ||
    loading ||
    (selectedOrder && !canOverrideStatus && selectedOrder.status !== "on_dine");

  return (
    <>
      {/* Main Table Action Dialog */}
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Manage Table {tableName}</DialogTitle>
          </DialogHeader>

          {uniqueAllOrders.length > 0 ? (
            <div className="mb-4">
              <label
                className="block text-sm font-medium mb-1"
                htmlFor="order-select"
              >
                Select Order:
              </label>
              <select
                id="order-select"
                className="w-full rounded-xl px-2 py-3 bg-card border"
                value={selectedOrder ? getOrderKey(selectedOrder) : ""}
                onChange={(e) => {
                  const order = findOrderByKey(e.target.value);
                  setSelectedOrder(order || null);
                }}
              >
                <option value="" disabled>
                  -- Select an order --
                </option>
                {uniqueAllOrders.map((order) => (
                  <option key={getOrderKey(order)} value={getOrderKey(order)}>
                    #{order.id || order.offlineId?.substring(0, 6)} -
                    {order.status} -
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleTimeString()
                      : "Offline"}
                    {order.offlineId && " (Offline)"}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="mb-4 text-sm text-gray-500">
              No active orders for this table.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <ActionButton
              label="New Order"
              icon={<Plus size={20} />}
              onClick={handleAssignNewOrder}
              disabled={loading}
              className="bg-primary hover:bg-primary/90"
            />
            <ActionButton
              label="Order Add-ons"
              icon={<Utensils size={20} />}
              onClick={handleAddOn}
              disabled={loading || !selectedOrder}
              className="bg-yellow-500 hover:bg-yellow-600"
            />
            <ActionButton
              label="Complete"
              icon={<Check size={20} />}
              onClick={() => setConfirmAction("complete")}
              disabled={isCompleteButtonDisabled}
              className="bg-green-600 hover:bg-green-700"
            />
            <ActionButton
              label="Cancel"
              icon={<AlertCircle size={20} />}
              onClick={() => setConfirmAction("cancel")}
              disabled={loading || !selectedOrder}
              className="bg-red-600 hover:bg-red-700"
            />
            <Button
              variant={"outline"}
              onClick={() => setShowViewOrder(true)}
              disabled={!selectedOrder}
              className="col-span-2 flex items-center border justify-center gap-2 mt-1 py-2.5 cursor-pointer rounded-xl text-sm "
            >
              <Eye size={16} />
              View Order
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* AddOn Modal */}
      {showAddOnModal && selectedOrder && (
        <AddOnModal
          orderId={selectedOrder.id || selectedOrder.offlineId}
          dish={selectedOrder.items?.[0]?.dish}
          onClose={() => setShowAddOnModal(false)}
        />
      )}

      {/* View Order Dialog */}
      {showViewOrder && selectedOrder && (
        <ViewOrderDialog
          order={selectedOrder}
          tableName={tableName}
          onClose={() => setShowViewOrder(false)}
        />
      )}

      {/* Confirmation Dialog (Replaced AlertDialog) */}
      <Dialog open={!!confirmAction} onOpenChange={(open) => !open && handleCancelConfirm()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "complete" ? "Complete Order" : "Cancel Order"}
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to {confirmAction} order #
              {selectedOrder?.id || selectedOrder?.offlineId?.substring(0, 6)} at
              table {tableName}?
            </DialogDescription>
          </DialogHeader>
          
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              onClick={handleConfirm}
              disabled={loading}
              size={'lg'}
              className={
                confirmAction === "cancel"
                  ? "bg-red-600 hover:bg-red-700 flex-1"
                  : "bg-green-600 hover:bg-green-700 flex-1"
              }
            >
              {loading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Processing...
                </div>
              ) : (
                `Yes, ${confirmAction === "cancel" ? "Cancel" : "Complete"}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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