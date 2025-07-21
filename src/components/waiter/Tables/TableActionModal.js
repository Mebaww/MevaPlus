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
  visits = [],  
}) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);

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

      await axios.post(endpoint, { orderId: selectedOrder.id });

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

          {/* Orders list dropdown/select */}
          {allOrders.length > 0 ? (
            <div className="mb-4">
              <label htmlFor="order-select" className="block text-sm font-medium mb-1">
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
                    #{order.id} - {order.status} - {new Date(order.createdAt).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="mb-4 text-sm text-gray-500">No active orders for this table.</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleAssignNewOrder}
              disabled={loading}
              className="flex flex-col items-center justify-center p-3 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus size={20} />
              <span className="text-sm mt-1">New Order</span>
            </button>

            <button
              onClick={handleAddOn}
              disabled={loading || !selectedOrder}
              className="flex flex-col items-center justify-center p-3 bg-yellow-500 text-white rounded-xl hover:bg-yellow-600 disabled:opacity-50"
              title={selectedOrder ? "Order Add-ons" : "Select an order first"}
            >
              <Utensils size={20} />
              <span className="text-sm mt-1">Order Add-ons</span>
            </button>

            <button
              onClick={() => setConfirmAction("complete")}
              disabled={loading || !selectedOrder}
              className="flex flex-col items-center justify-center p-3 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:opacity-50"
            >
              <Check size={20} />
              <span className="text-sm mt-1">Complete</span>
            </button>

            <button
              onClick={() => setConfirmAction("cancel")}
              disabled={loading || !selectedOrder}
              className="flex flex-col items-center justify-center p-3 bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-50"
            >
              <AlertCircle size={20} />
              <span className="text-sm mt-1">Cancel</span>
            </button>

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

      {/* Add-On Modal */}
      {showAddOnModal && selectedOrder && (
        <AddOnModal
          orderId={selectedOrder.id}
          dish={selectedOrder.items?.[0]?.dish} // or customize as needed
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

      {/* Confirmation Dialog */}
      <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <DialogContent className="max-w-xs text-center space-y-4">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "complete" ? "Complete Order" : "Cancel Order"}
            </DialogTitle>
          </DialogHeader>

          <p className="text-gray-600 text-sm">
            Are you sure you want to {confirmAction} order #
            {selectedOrder?.id} at table {tableName}?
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
