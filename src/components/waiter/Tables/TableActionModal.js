// /app/waiter/components/TableActionModal.js
"use client";

import { useState } from "react";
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
import {
  X,
  Check,
  Plus,
  AlertCircle,
  Utensils,
  Eye,
} from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";
import AddOnModal from "../../shared/Cart/addOnModal";
import ViewOrderDialog from "./ViewOrderDialog";
import { Button } from "@/components/ui/button";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";

export default function TableActionDialog({
  open,
  onClose,
  tableId,
  tableName,
  visits = [],
}) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);
  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const allOrders = visits.flatMap((visit) => visit.orders || []);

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
    if (!confirmAction || !selectedOrder?.id) return;

    setLoading(true);
    try {
      const endpoint =
        confirmAction === "complete"
          ? "/api/order/complete"
          : "/api/order/cancel";

      const { data: updatedOrder } = await axios.post(endpoint, {
        orderId: selectedOrder.id,
      });

      if (isConnected) {
        socket.emit("order-status-update", { order: updatedOrder, room: businessId });
        console.log("Sent order status update via socket:", updatedOrder.id);
      } else {
        console.warn("Socket not connected. The table status will not update in real-time.");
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
                className="w-full border rounded p-2"
                value={selectedOrder?.id || ""}
                onChange={(e) => {
                  const order = allOrders.find(
                    (o) => o.id.toString() === e.target.value
                  );
                  setSelectedOrder(order || null);
                }}
              >
                <option value="" disabled>
                  -- Select an order --
                </option>
                {allOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    #{order.id} - {order.status} -{" "}
                    {new Date(order.createdAt).toLocaleString()}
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
              className="col-span-2 flex items-center bg-black/80 justify-center gap-2 mt-1 py-2.5 cursor-pointer border rounded-xl text-sm text-white hover:bg-gray-300 hover:text-black"
            >
              <Eye size={16} />
              View Order
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {showAddOnModal && selectedOrder && (
        <AddOnModal
          orderId={selectedOrder.id}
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

          <p className="text-sm text-muted-foreground">
            Are you sure you want to {confirmAction} order #{selectedOrder?.id} at
            table {tableName}?
          </p>

          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel disabled={loading}>No, Go Back</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={loading}
              className={confirmAction === "cancel" ? "bg-red-600 hover:bg-red-700" : ""}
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