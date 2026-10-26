"use client";

import React, { useState, useCallback, useEffect } from "react";
import { CheckCircle2, MoreVertical, ReceiptText } from "lucide-react";
import TableActionDialog from "./TableActionModal";
import { Dish, RestaurantSettingsSummary, TableStatus, VisitSummary } from "@/types/pos";

const getStatusColor = (status: TableStatus) => {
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

export interface TableCardProps {
  id: number;
  name: string;
  status?: TableStatus;
  shape?: string | null;
  capacity?: number | null;
  dishes?: Dish[];
  selected?: boolean;
  visits?: VisitSummary[];
  onSelect?: () => void;
  settings?: RestaurantSettingsSummary;
  onVisitClosed?: (closedVisitId: number) => void;
}

export default function TableCard({
  id,
  name,
  status = "available",
  shape = "square",
  capacity = null,
  dishes = [],
  selected,
  visits = [],
  onSelect,
  settings,
  onVisitClosed,
}: TableCardProps) {
  const [showModal, setShowModal] = useState(false);
  const [localVisits, setLocalVisits] = useState<VisitSummary[]>(visits);
  const [localStatus, setLocalStatus] = useState<TableStatus>(status);

  // Keep state in sync when props change
  useEffect(() => {
    setLocalVisits(visits);
    setLocalStatus(status);
  }, [visits, status]);

  const openModal = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setShowModal(true);
  }, []);

  const closeModal = useCallback(() => {
    setShowModal(false);
  }, []);

  const handleClick = useCallback(() => {
    if (localStatus === "available") onSelect?.();
  }, [localStatus, onSelect]);

  // A visit stays open until the table is released, so `paid` without
  // `endedAt` means "settled, waiting for release" — not "free".
  const paidVisit = localVisits.find(
    (visit) => !visit.endedAt && visit.status === "paid"
  );
  const billingVisit = !paidVisit
    ? localVisits.find((visit) => !visit.endedAt && visit.status === "billing")
    : undefined;
  const awaitingRelease = Boolean(paidVisit);
  const awaitingPayment = Boolean(billingVisit);

  const statusLabel = awaitingRelease
    ? "Paid"
    : awaitingPayment
      ? "Billing"
      : localStatus === "on_dine"
        ? "In Use"
        : localStatus.charAt(0).toUpperCase() + localStatus.slice(1);

  // Payment state is the thing waiters need at a glance: a paid visit still
  // holds the table until it is released, and a billing visit is waiting on
  // payment. Both outrank the generic "In Use" label.
  const statusColor = awaitingRelease
    ? "bg-emerald-100 text-emerald-800 ring-1 ring-inset ring-emerald-300"
    : awaitingPayment
      ? "bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-300"
      : getStatusColor(localStatus);

  // Count all active orders (including offline)
  const totalActiveOrders = localVisits.reduce((acc, visit) => {
    if (visit.endedAt) return acc;

    const activeOrdersInVisit = visit.orders?.filter(
      (order) => order.status !== "completed" && order.status !== "cancelled"
    );
    return acc + (activeOrdersInVisit?.length || 0);
  }, 0);

  // Check for offline orders
  const hasOfflineOrders = localVisits.some((visit) =>
    visit.orders?.some((o) => o.offline)
  );

  // Update table status when active visits change
  useEffect(() => {
    const hasActiveVisit = localVisits.some((visit) => {
      if (visit.endedAt) return false;

      // A paid/billing visit still holds the table even if its live-order
      // list is temporarily empty (orders are filtered by status server-side).
      if (visit.status === "paid" || visit.status === "billing") return true;

      return visit.orders?.some((order) => order.status !== "cancelled");
    });

    const newStatus: TableStatus = hasActiveVisit ? "on_dine" : "available";
    if (newStatus !== localStatus) setLocalStatus(newStatus);
  }, [localVisits, localStatus]);

  return (
    <>
      <div
        onClick={handleClick}
        role="button"
        tabIndex={localStatus === "available" ? 0 : -1}
        onKeyDown={(e) => {
          if (e.key === "Enter" && localStatus === "available") onSelect?.();
        }}
        aria-label={
          awaitingRelease
            ? `Table ${name} is paid and awaiting release`
            : awaitingPayment
              ? `Table ${name} is billing and awaiting payment`
              : localStatus === "available"
                ? `Assign table ${name}`
                : `Table ${name} is currently in use`
        }
        className={`relative p-3 rounded-xl shadow-sm max-w-[200px] transition cursor-pointer bg-card
          hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary
          ${
            selected
              ? "ring-2 ring-primary border-primary"
              : awaitingRelease
                ? "border-emerald-300 ring-1 ring-emerald-300/70"
                : awaitingPayment
                  ? "border-amber-300 ring-1 ring-amber-300/70"
                  : "border-gray-200"
          }
          ${localStatus !== "available" ? "cursor-default hover:shadow-sm" : ""}
        `}
        title={
          awaitingRelease
            ? "Paid — release the table to reuse it"
            : awaitingPayment
              ? "Billing — awaiting payment"
              : localStatus === "available"
                ? "Click to assign this table"
                : "Table in use"
        }
      >
        {/* Open modal if table has active visits */}
        {localStatus === "on_dine" && (
          <button
            type="button"
            onClick={openModal}
            className="absolute top-2 right-2 text-muted-foreground hover:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary rounded"
            title="View Order Details"
            aria-label={`View order details for table ${name}`}
          >
            <MoreVertical size={18} />
          </button>
        )}

        {/* Active order count badge */}
        {totalActiveOrders > 0 && (
          <span
            className="absolute top-2 left-2 text-xs font-semibold text-white bg-primary px-2 py-0.5 rounded-full shadow-sm select-none"
            aria-label={`${totalActiveOrders} active orders`}
          >
            {totalActiveOrders} {totalActiveOrders === 1 ? "order" : "orders"}
          </span>
        )}

        {/* Offline order indicator */}
        {hasOfflineOrders && (
          <span
            className="absolute bottom-2 right-2 text-[10px] bg-yellow-200 text-yellow-800 px-1.5 py-0.5 rounded font-medium shadow-sm select-none"
            title="Offline order pending sync"
          >
            Offline
          </span>
        )}

        {/* Table shape */}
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

        {/* Status label — payment state outranks occupancy for at-a-glance use */}
        <div className="mt-2 text-center">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full select-none ${statusColor}`}
          >
            {awaitingRelease && <CheckCircle2 size={11} aria-hidden="true" />}
            {awaitingPayment && <ReceiptText size={11} aria-hidden="true" />}
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Modal */}
      <TableActionDialog
        open={showModal}
        onClose={closeModal}
        visitIds={localVisits.map((v) => v.id)}
        tableId={id}
        dishes={dishes}
        settings={settings}
        visits={localVisits}
        tableName={name}
        onVisitClosed={onVisitClosed}
      />
    </>
  );
}
