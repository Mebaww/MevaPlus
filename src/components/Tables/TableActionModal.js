"use client";

import React from "react";
import { X, Check, Plus, AlertCircle } from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/store/cart";

export default function TableActionModal({ tableId, orderId, onClose }) {
  const router = useRouter();
  const assignTable = useCartStore((s) => s.assignTable);

  const handle = async (type) => {
    try {
      if (type === "complete") {
        await axios.post("/api/order/complete", { orderId });
      } else if (type === "cancel") {
        await axios.post("/api/order/cancel", { orderId });
      } else if (type === "add") {
        assignTable(tableId);
        router.push("/");
        return;
      }
      onClose();
      router.refresh?.();
    } catch (err) {
      console.error(`${type} failed`, err);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/50  flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-[300px] rounded-xl p-6 shadow-xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Manage Table T{tableId}
          </h2>
          <button
            onClick={onClose}
            className="text-black cursor-pointer rounded-full p-1 font-bold hover:scale-125"
          >
            <X size={24} />
          </button>
        </div>
        <div className="space-y-3">
          <button
            onClick={() => handle("add")}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-lg bg-primary text-white hover:bg-primary-dark"
          >
            <Plus size={16} /> Add Order
          </button>
          <button
            onClick={() => handle("complete")}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700"
          >
            <Check size={16} /> Complete Order
          </button>

          <button
            onClick={() => handle("cancel")}
            className="w-full flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium rounded-lg bg-red-700 text-white hover:bg-red-700"
          >
            <AlertCircle size={16} /> Cancel Order
          </button>
        </div>
      </div>
    </div>
  );
}
