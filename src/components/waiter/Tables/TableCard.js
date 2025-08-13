"use client";

import React, { useState, useCallback } from "react";
import { MoreVertical } from "lucide-react";
import TableActionDialog from "./TableActionModal";

const getStatusColor = (status) => {
  switch (status) {
    case "available":
      return "bg-green-100 text-green-700";
    case "reserved":
      return "bg-red-100 text-red-700";
    case "on_dine":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
};

export default function TableCard({
  id,
  name,
  status = "available",
  shape = "square",
  capacity = null,
  selected,
  visits = [],
  activeVisit = null,
  activeOrders = [],
  onSelect,
}) {
  const [showModal, setShowModal] = useState(false);

  const openModal = useCallback((e) => {
    e.stopPropagation();
    setShowModal(true);
  }, []);

  const closeModal = useCallback(() => {
    setShowModal(false);
  }, []);

  const handleClick = useCallback(() => {
    if (status === "available") onSelect?.();
  }, [status, onSelect]);

  const statusLabel =
    status === "on_dine"
      ? "In Use"
      : status.charAt(0).toUpperCase() + status.slice(1);

  // --- THIS IS THE CORRECTED LOGIC ---
  // Count only the orders that are NOT completed or cancelled
  const totalActiveOrders = visits.reduce((acc, visit) => {
    const activeOrdersInVisit = visit.orders?.filter(
      (order) => order.status !== "completed" && order.status !== "cancelled"
    );
    return acc + (activeOrdersInVisit?.length || 0);
  }, 0);

  return (
    <>
      <div
        onClick={handleClick}
        role="button"
        tabIndex={status === "available" ? 0 : -1}
        onKeyDown={(e) => {
          if (e.key === "Enter" && status === "available") onSelect?.();
        }}
        aria-label={
          status === "available"
            ? `Assign table ${name}`
            : `Table ${name} is currently in use`
        }
        className={`relative p-3 rounded-xl shadow-sm max-w-[200px] transition cursor-pointer  bg-card
          hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary
          ${selected ? "ring-2 ring-primary border-primary" : "border-gray-200"}
          ${status !== "available" ? "cursor-default hover:shadow-sm" : ""}
        `}
        title={
          status === "available" ? "Click to assign this table" : "Table in use"
        }
      >
        {status === "on_dine" && (
          <button
            type="button"
            onClick={openModal}
            className="absolute top-2 right-2  text-muted-foreground hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary rounded"
            title="View Order Details"
            aria-label={`View order details for table ${name}`}
          >
            <MoreVertical size={18} />
          </button>
        )}

        {/* Use the new totalActiveOrders count */}
        {totalActiveOrders > 0 && (
          <span
            className="absolute top-2 left-2 text-xs font-semibold text-secondary-foreground bg-secondary px-2 py-0.5 rounded-full shadow-sm select-none"
            aria-label={`${totalActiveOrders} orders active`}
          >
            {totalActiveOrders} {totalActiveOrders === 1 ? "order" : "orders"}
          </span>
        )}

        <div
          className={`w-20 h-20 mx-auto flex items-center justify-center text-center shadow-inner
            ${shape === "round" ? "rounded-full" : "rounded-lg"}
            bg-sidebar-accent
          `}
          aria-hidden="true"
        >
          <div>
            <p className="font-bold text-lg text-card-foreground">{name}</p>
            {capacity && (
              <p className="text-xs text-muted-foreground">Seats {capacity}</p>
            )}
          </div>
        </div>

        <div className="mt-2 text-center">
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full select-none ${getStatusColor(
              status
            )}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      <TableActionDialog
        open={showModal}
        onClose={closeModal}
        tableId={id}
        visits={visits}
        activeVisit={activeVisit}
        activeOrders={activeOrders}
        tableName={name}
      />
    </>
  );
}
