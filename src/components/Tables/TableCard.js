"use client";

import React, { useState } from "react";
import { MoreVertical } from "lucide-react";
import TableActionModal from "./TableActionModal";

export default function TableCard({
  id,
  orderId = null,
  name,
  status = "available",
  shape = "square",
  capacity = null,
  selectedTableId,
  dish,
  onSelect,
}) {
  const [showModal, setShowModal] = useState(false);
  const isSelected = selectedTableId?.id === id;

  const statusColor = {
    available: "bg-green-100 text-green-700",
    reserved: "bg-red-100 text-red-700",
    "on_dine": "bg-blue-100 text-blue-700",
  }[status] || "bg-gray-100 text-gray-600";

  return (
    <>
      <div
        onClick={() => status === "available" && onSelect?.(id)}
        className={`relative p-2 rounded-xl shadow-sm max-w-[200px] hover:shadow-md transition cursor-pointer bg-white border ${isSelected ? "ring-2 ring-primary" : "border-gray-200"}`}
      >
        {/* Manage icon */}
        {status === "on_dine" && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowModal(true);
            }}
            className="absolute top-2 right-2 text-gray-500 hover:text-gray-700"
          >
            <MoreVertical size={18} />
          </button>
        )}

        {/* Order Tag */}
        {orderId && (
          <span className="absolute top-2 left-2 text-xs font-medium text-white bg-primary px-2 py-0.5 rounded-full shadow-sm">
            #{orderId}
          </span>
        )}
        {/* Table Shape */}
        <div
          className={`w-20 h-20 mx-auto flex items-center justify-center text-center shadow-inner ${
            shape === "round" ? "rounded-full" : "rounded-lg"
          } bg-gradient-to-br from-gray-100 to-gray-200`}
        >
          <div>
            <p className="font-bold text-lg text-gray-700">{name}</p>
            {capacity && <p className="text-xs text-gray-500">Seats {capacity}</p>}
          </div>
        </div>

        {/* Status Label */}
        <div className="mt-2 text-center">
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${statusColor}`}>
            {status === "on-dine" ? "In Use" : status.charAt(0).toUpperCase() + status.slice(1)}
          </span>
        </div>
      </div>

      {showModal && (
        <TableActionModal
          tableId={id}
          tableName= {name}
          orderId={orderId}
          dish={dish}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
}
