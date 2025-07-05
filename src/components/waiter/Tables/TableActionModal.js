"use client";

import React, { useState, useEffect } from "react";
import { X, Check, Plus, AlertCircle, Utensils } from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";
import AddOnModal from "../../shared/Cart/addOnModal";

export default function TableActionModal({ tableId,tableName, orderId, dish, onClose }) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);
  const [showAddOnModal, setShowAddOnModal] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    console.log("TableActionModal mounted with dish:", dish);
  }, [dish]);

  const handle = async (type) => {
    if (type === "add") {
      assignTable({id: tableId, name: tableName});
      router.push("/");
      return;
    }

    const confirmMsg =
      type === "complete"
        ? "Are you sure you want to complete the order?"
        : "Are you sure you want to cancel the order?";

    const confirmed = window.confirm(confirmMsg);
    if (!confirmed) return;

    setLoading(true);
    try {
      const endpoint =
        type === "complete" ? "/api/order/complete" : "/api/order/cancel";
      await axios.post(endpoint, { orderId });

      onClose();
      router.refresh?.();
    } catch (err) {
      console.error(`${type} failed`, err);
      alert("Action failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Render AddOn modal on top if triggered
  if (showAddOnModal && dish) {
    return (
      <AddOnModal
        orderId={orderId}
        dish={dish}
        onClose={() => setShowAddOnModal(false)}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-[320px] rounded-xl p-6 shadow-xl space-y-4">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-lg font-semibold text-gray-800">
            Manage Table T{tableId}
          </h2>
          <button
            onClick={onClose}
            disabled={loading}
            aria-label="Close modal"
            className="text-black cursor-pointer rounded-full p-1 hover:scale-110 disabled:opacity-50"
          >
            <X size={22} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handle("add")}
            disabled={loading}
            className="flex flex-col items-center justify-center p-3 bg-primary text-white rounded-xl hover:bg-primary/90 disabled:opacity-50"
            type="button"
          >
            <Plus size={20} />
            <span className="text-sm mt-1">New Order</span>
          </button>

          <button
            onClick={() => setShowAddOnModal(true)}
            disabled={loading || !dish}
            className="flex flex-col items-center justify-center p-3 bg-yellow-500 text-white rounded-xl hover:bg-yellow-600 disabled:opacity-50"
            title={dish ? "Order Add-ons" : "No dish selected"}
            type="button"
          >
            <Utensils size={20} />
            <span className="text-sm mt-1">Order Add-ons</span>
          </button>

          <button
            onClick={() => handle("complete")}
            disabled={loading}
            className="flex flex-col items-center justify-center p-3 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:opacity-50"
            type="button"
          >
            <Check size={20} />
            <span className="text-sm mt-1">Complete</span>
          </button>

          <button
            onClick={() => handle("cancel")}
            disabled={loading}
            className="flex flex-col items-center justify-center p-3 bg-red-600 text-white rounded-xl hover:bg-red-700 disabled:opacity-50"
            type="button"z
          >
            <AlertCircle size={20} />
            <span className="text-sm mt-1">Cancel</span>
          </button>
        </div>
      </div>
    </div>
  );
}
