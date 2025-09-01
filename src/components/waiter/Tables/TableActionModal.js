"use client";

import { useState, useEffect } from "react";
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
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { X, Check, Plus, AlertCircle, Utensils, Eye } from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";
import AddOnModal from "../../shared/Cart/addOnModal";
import ViewOrderDialog from "./ViewOrderDialog";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";

export default function TableActionDialog({
  open,
  onClose,
  tableId,
  tableName,
  visits = [],
}) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);
  const ordersQueue = useCartStore((s) => s.ordersQueue);
  const syncOrders = useCartStore((s) => s.syncOrders);

  const { data: session } = useSession();
  const tenantId = session?.user?.tenantId;
  const { socket, isConnected } = useSocket(tenantId);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  // Combine server orders (from visits) and offline queue for this table
const allOrders = [
  ...visits.flatMap((v) => v.orders || []),
  ...ordersQueue.filter((o) => o.tableId === tableId),
].reduce((acc, order) => {
  // Use server id if available, otherwise offlineId
  const key = order.id || order.offlineId;
  if (!acc.some((o) => (o.id || o.offlineId) === key)) {
    acc.push(order);
  }
  return acc;
}, []);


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
      const state = useCartStore.getState();

      // --- OFFLINE ORDER ---
      if (selectedOrder.pendingSync) {
        const updatedStatus =
          confirmAction === "complete" ? "completed" : "canceled";

        // Update local offline order status
        state.setOrdersQueue(
          state.ordersQueue.map((o) =>
            o.offlineId === selectedOrder.offlineId
              ? { ...o, status: updatedStatus }
              : o
          )
        );

        toast.success(
          `Offline order marked as ${updatedStatus}. It will sync when online.`
        );

        // Emit socket update even if offline (client can show pending status)
        if (socket && isConnected) {
          socket.emit("order-status-update", {
            order: { ...selectedOrder, status: updatedStatus },
            room: tenantId,
          });
        }
      }
      // --- ONLINE ORDER ---
      else {
        const endpoint =
          confirmAction === "complete"
            ? "/api/order/complete"
            : "/api/order/cancel";
        const { data: updatedOrder } = await axios.post(endpoint, {
          orderId: selectedOrder.id,
        });

        if (socket && isConnected) {
          socket.emit("order-status-update", {
            order: updatedOrder,
            room: tenantId,
          });
        }
      }

      onClose();
    } catch (err) {
      console.error(`${confirmAction} failed`, err);
      toast.error("Action failed. Please try again.");
    } finally {
      setLoading(false);
      setConfirmAction(null);
    }
  };

  // Auto-sync offline orders when online
  useEffect(() => {
    if (navigator.onLine && ordersQueue.length > 0) {
      syncOrders();
    }
  }, [ordersQueue, syncOrders]);

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Manage Table {tableName}</DialogTitle>
          </DialogHeader>

          {allOrders.length > 0 ? (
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
                value={selectedOrder?.id || selectedOrder?.offlineId || ""}
                onChange={(e) => {
                  const [idPart, offlineIdPart] = e.target.value.split("-");
                  const order = allOrders.find(
                    (o) =>
                      (o.id?.toString() === idPart && !o.offlineId) ||
                      o.offlineId === offlineIdPart
                  );
                  setSelectedOrder(order || null);
                }}
              >
                <option value="" disabled>
                  -- Select an order --
                </option>
                {allOrders.map((order) => (
                  <option
                    key={`${order.id || "off"}-${order.offlineId || "noid"}`}
                    value={`${order.id || "off"}-${order.offlineId || "noid"}`}
                  >
                    #{order.id || order.offlineId?.substring(0, 6)} -{" "}
                    {order.status} - {order.status} -{" "}
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleString()
                      : "Offline"}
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
              disabled={loading || !selectedOrder}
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
              variant={'outline'}
              onClick={() => setShowViewOrder(true)}
              disabled={!selectedOrder}
              className="col-span-2 flex items-center  border justify-center gap-2 mt-1 py-2.5 cursor-pointer  rounded-xl text-sm "
            >
              <Eye size={16} />
              View Order
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {showAddOnModal && selectedOrder && (
        <AddOnModal
          orderId={selectedOrder.id || selectedOrder.offlineId}
          dish={selectedOrder.items?.[0]?.dish}
          onClose={() => setShowAddOnModal(false)}
        />
      )}

      {showViewOrder && selectedOrder && (
        <ViewOrderDialog
          order={selectedOrder}
          tableName={tableName}
          onClose={() => setShowViewOrder(false)}
        />
      )}

      <AlertDialog
        open={!!confirmAction}
        onOpenChange={() => setConfirmAction(null)}
      >
        <AlertDialogContent className="text-center">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "complete" ? "Complete Order" : "Cancel Order"}
            </AlertDialogTitle>
          </AlertDialogHeader>

          <p className="text-sm text-foreground">
            Are you sure you want to {confirmAction} order #
            {selectedOrder?.id || selectedOrder?.offlineId.substring(0, 6)} at
            table {tableName}?
          </p>

          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel disabled={loading}>
              No, Go Back
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={loading}
              className={
                confirmAction === "cancel"
                  ? "bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:text-white"
                  : "text-white"
              }
            >
              Yes, {confirmAction === "cancel" ? "Cancel" : "Complete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ActionButton({ label, icon, onClick, disabled, className }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center p-3 text-white rounded-xl disabled:opacity-50 ${className}`}
    >
      {icon}
      <span className="text-sm mt-1">{label}</span>
    </button>
  );
}
