"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { X, Check, Plus, AlertCircle, Utensils, Eye } from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";
import AddOnModal from "../../shared/Cart/addOnModal";
import ViewOrderDialog from "./ViewOrderDialog";
import { Button } from "@/components/ui/button";

export default function TableActionDialog({
  open,
  onClose,
  tableId,
  tableName,
  order,
  orderId,
  dish,
}) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [showViewOrder, setShowViewOrder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // "complete" | "cancel"

  const handle = (type) => {
    if (type === "add") {
      assignTable({ id: tableId, name: tableName });
      router.push("/waiter");
      return;
    }
    setConfirmAction(type);
  };

  const handleConfirm = async () => {
    if (!confirmAction || !orderId) return;
    setLoading(true);

    try {
      const endpoint =
        confirmAction === "complete"
          ? "/api/order/complete"
          : "/api/order/cancel";

      await axios.post(endpoint, { orderId });

      onClose();
      router.refresh?.();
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
      {/* Main Action Dialog */}
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Manage Table {tableName}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <button
              onClick={() => handle("add")}
              disabled={loading}
              className="flex flex-col items-center justify-center p-3 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus size={20} />
              <span className="text-sm mt-1">New Order</span>
            </button>

            <button
              onClick={() => setShowAddOnModal(true)}
              disabled={loading || !dish}
              className="flex flex-col items-center justify-center p-3 bg-yellow-500 text-white rounded-xl hover:bg-yellow-600 disabled:opacity-50"
              title={dish ? "Order Add-ons" : "No dish selected"}
            >
              <Utensils size={20} />
              <span className="text-sm mt-1">Order Add-ons</span>
            </button>

            <button
              onClick={() => handle("complete")}
              disabled={loading}
              className="flex flex-col items-center justify-center p-3 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:opacity-50"
            >
              <Check size={20} />
              <span className="text-sm mt-1">Complete</span>
            </button>

            <button
              onClick={() => handle("cancel")}
              disabled={loading}
              className="flex flex-col items-center justify-center p-3 bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-50"
            >
              <AlertCircle size={20} />
              <span className="text-sm mt-1">Cancel</span>
            </button>

            <button
              onClick={() => setShowViewOrder(true)}
              disabled={!orderId}
              className="col-span-2 flex items-center bg-black/80 justify-center gap-2 mt-1 py-2.5 cursor-pointer border rounded-xl text-sm text-white hover:bg-gray-300 hover:text-black"
            >
              <Eye size={16} />
              View Order
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add-On Modal */}
      {showAddOnModal && dish && (
        <AddOnModal
          orderId={orderId}
          dish={dish}
          onClose={() => setShowAddOnModal(false)}
        />
      )}

      {/* View Order Dialog */}
      {showViewOrder && order && (
        <ViewOrderDialog
          order={order}
          tableName={tableName}
          onClose={() => setShowViewOrder(false)}
        />
      )}

      {/* Confirmation Dialog */}
      <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <DialogContent className="max-w-xs text-center space-y-4">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "complete" ? "Complete Order" : "Cancel Order"}
            </DialogTitle>
          </DialogHeader>

          <p className="text-gray-600 text-sm">
            Are you sure you want to{" "}
            {confirmAction === "complete" ? "complete" : "cancel"} order #
            {orderId} at table {tableName}?
          </p>

          <DialogFooter className="flex justify-between mt-4">
            <Button
              variant="outline"
              onClick={() => setConfirmAction(null)}
              disabled={loading}
            >
              No, Go Back
            </Button>
            <Button
              variant={confirmAction === "cancel" ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={loading}
            >
              Yes, {confirmAction === "cancel" ? "Cancel" : "Complete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
