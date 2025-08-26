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
import { Button } from "@/components/ui/button";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";

export default function TableActionDialog({ open, onClose, tableId, tableName, visits = [] }) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);
const ordersQueue = useCartStore((s) => s.ordersQueue);
const syncOrders = useCartStore((s) => s.syncOrders);


  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  // Combine online and offline orders for this table
  const allOrders = [
    ...visits.flatMap((v) => v.orders || []),
    ...ordersQueue.filter((o) => o.tableId === tableId),
  ];

  const handleAssignNewOrder = () => {
    assignTable({ id: tableId, name: tableName });
    router.push("/waiter");
  };

  const handleAddOn = () => {
    if (!selectedOrder) {
      alert("Please select an order first.");
      return;
    }
    setShowAddOnModal(true);
  };

  const handleConfirm = async () => {
    if (!confirmAction || !selectedOrder) return;

    setLoading(true);

    try {
      // Offline order handling
      if (selectedOrder.offline) {
        if (confirmAction === "complete" || confirmAction === "cancel") {
          // Remove offline order locally
          useCartStore.getState().setOrdersQueue(
            ordersQueue.filter((o) => o.offlineId !== selectedOrder.offlineId)
          );
        }
        alert(`Offline order marked as ${confirmAction}. It will sync when online.`);
      } else {
        const endpoint =
          confirmAction === "complete"
            ? "/api/order/complete"
            : "/api/order/cancel";

        const { data: updatedOrder } = await axios.post(endpoint, {
          orderId: selectedOrder.id,
        });

        if (isConnected) {
          socket.emit("order-status-update", { order: updatedOrder, room: businessId });
        }
      }

      onClose();
    } catch (err) {
      console.error(`${confirmAction} failed`, err);
      alert("Action failed. Please try again.");
    } finally {
      setLoading(false);
      setConfirmAction(null);
    }
  };

  // Automatically try to sync offline orders when online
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
              <label className="block text-sm font-medium mb-1" htmlFor="order-select">
                Select Order:
              </label>
              <select
                id="order-select"
                className="w-full rounded-xl px-2 py-3 bg-card"
                value={selectedOrder?.id || selectedOrder?.offlineId || ""}
                onChange={(e) => {
                  const order = allOrders.find(
                    (o) =>
                      o.id?.toString() === e.target.value ||
                      o.offlineId === e.target.value
                  );
                  setSelectedOrder(order || null);
                }}
              >
                <option value="" disabled>
                  -- Select an order --
                </option>
                {allOrders.map((order) => (
                  <option
                    key={order.id || order.offlineId}
                    value={order.id || order.offlineId}
                  >
                    #{order.id || "OFF"} - {order.status} -{" "}
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleString()
                      : "Offline (No Date)"}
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
            <button
              onClick={() => setShowViewOrder(true)}
              disabled={!selectedOrder}
              className="col-span-2 flex items-center bg-neutral-700 dark:bg-card text-white justify-center gap-2 mt-1 py-2.5 cursor-pointer border rounded-xl text-sm "
            >
              <Eye size={16} />
              View Order
            </button>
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

      <AlertDialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <AlertDialogContent className="text-center">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "complete" ? "Complete Order" : "Cancel Order"}
            </AlertDialogTitle>
          </AlertDialogHeader>

          <p className="text-sm text-foreground">
            Are you sure you want to {confirmAction} order #
            {selectedOrder?.id || "OFF"} at table {tableName}?
          </p>

          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel disabled={loading}>No, Go Back</AlertDialogCancel>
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
