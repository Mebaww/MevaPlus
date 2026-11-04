"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Armchair, CheckCircle2, ReceiptText } from "lucide-react";
import { useSocket } from "@/hooks/use-socket";
import { useCartStore } from "@/lib/store/cart";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import TableCard from "./TableCard";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import {
  OrderSummary,
  RestaurantSettingsSummary,
  Table,
  VisitSummary,
} from "@/types/pos";
import type { OfflineOrder } from "@/types/cart";
import type {
  OrderEventPayload,
  OrderPlacedPayload,
  RealtimeOrder,
  VisitPayload,
} from "@/types/socket";

/**
 * Projects a queued offline order into the same shape as a server order so the
 * table card and its modal can render it without unsafe casts. Offline rows use
 * negative ids because they do not exist on the server yet; the modal only uses
 * them as React keys and never calls server actions with them.
 */
function toOfflineOrderSummary(order: OfflineOrder, index: number): OrderSummary {
  return {
    id: -(index + 1),
    createdAt: order.createdAt,
    status: "ordered",
    type: order.type,
    guests: order.guests ?? 0,
    userId: Number(order.userId ?? 0),
    restaurantId: order.restaurantId ?? 0,
    total: order.total,
    tableId: order.tableId ?? null,
    items: order.items.map((item, itemIndex) => ({
      id: `offline-item-${itemIndex}`,
      dishId: typeof item.dishId === "number" ? item.dishId : undefined,
      name: item.name,
      quantity: item.quantity,
      basePrice: item.basePrice,
      addOnsTotal: item.addOnsTotal,
      totalPrice: item.totalPrice,
      note: item.note ?? null,
      addOns: item.addOns.map((addOn, addOnIndex) => ({
        id: `offline-addon-${addOnIndex}`,
        addOnId: addOn.addOnId,
        name: addOn.name,
        price: Number(addOn.price),
        quantity: addOn.quantity,
      })),
      modifierSelections: item.modifiers.flatMap((group) =>
        group.options.map((option, optionIndex) => ({
          id: `offline-modifier-${optionIndex}`,
          modifierGroupId: group.groupId,
          modifierOptionId: option.modifierOptionId,
          quantity: option.quantity,
          modifierGroup: { id: group.groupId, name: group.groupName },
          modifierOption: {
            id: option.modifierOptionId,
            name: option.name,
            price: Number(option.price),
          },
        }))
      ),
    })),
    offline: true,
    offlineId: order.offlineId,
  };
}

/**
 * Merge a server order into the visit currently rendered for its table.
 *
 * Every order event carries the complete projected order. Some of them create
 * a new order row (`order-placed` for a fresh order or an add-on), so the merge
 * must upsert instead of only replacing an existing row. Otherwise an add-on
 * would be invisible on the table board until the next full refresh.
 */
function upsertRealtimeOrder(
  visits: VisitSummary[],
  order: RealtimeOrder
): VisitSummary[] {
  const visitId = order.visitId;
  if (!visitId) return visits;

  const existingVisit = visits.find((visit) => visit.id === visitId);

  if (!existingVisit) {
    const liveOrders = [order];
    const allServed = liveOrders.every(
      (entry) => entry.status === "served" || entry.status === "completed"
    );

    return [
      ...visits,
      {
        id: visitId,
        restaurantId: order.restaurantId,
        status: allServed ? "billing" : "active",
        tableId: order.tableId ?? 0,
        table: order.table,
        user: order.user,
        orders: [order],
        endedAt: null,
      },
    ];
  }

  const existingOrder = existingVisit.orders.some(
    (entry) => entry.id === order.id
  );
  const orders = existingOrder
    ? existingVisit.orders.map((entry) =>
        entry.id === order.id ? order : entry
      )
    : [...existingVisit.orders, order];

  const liveOrders = orders.filter((entry) => entry.status !== "cancelled");
  const allServed =
    liveOrders.length > 0 &&
    liveOrders.every(
      (entry) => entry.status === "served" || entry.status === "completed"
    );

  return visits.map((visit) =>
    visit.id === visitId
      ? {
          ...visit,
          orders,
          status:
            visit.status === "paid" || visit.status === "closed"
              ? visit.status
              : allServed
                ? "billing"
                : "active",
          // A live order means the visit is open again. Without this a visit
          // that was locally marked ended (last order cancelled) would keep
          // hiding the table even after a new order reuses it.
          endedAt:
            visit.status === "paid" || visit.status === "closed"
              ? visit.endedAt
              : null,
          table: order.table || visit.table,
          user: order.user || visit.user,
        }
      : visit
  );
}

function LegendItem({
  dotClassName,
  label,
}: {
  dotClassName: string;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`h-2.5 w-2.5 rounded-full ${dotClassName}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

interface TableGridClientProps {
  tables: Table[];
  visits: VisitSummary[];
  settings?: RestaurantSettingsSummary;
}

type TableFilter = "all" | "paid" | "billing";

const FILTER_CHIP_BASE =
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

function filterChipClass(active: boolean, tone: TableFilter): string {
  if (tone === "paid") {
    return active
      ? "border-emerald-600 bg-emerald-600 text-white"
      : "border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-200/70";
  }
  if (tone === "billing") {
    return active
      ? "border-amber-500 bg-amber-500 text-amber-950"
      : "border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200/70";
  }
  return active
    ? "border-primary bg-primary text-primary-foreground"
    : "border-border bg-card text-muted-foreground hover:bg-muted";
}

function FilterCount({ value, active }: { value: number; active: boolean }) {
  return (
    <span
      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
        active ? "bg-white/20" : "bg-black/10"
      }`}
    >
      {value}
    </span>
  );
}

export default function TableGridClient({
  tables,
  visits,
  settings,
}: TableGridClientProps) {
  const [localTables, setLocalTables] = useState<Table[]>(tables);
  const [localVisits, setLocalVisits] = useState<VisitSummary[]>(visits);
  const [tableFilter, setTableFilter] = useState<TableFilter>("all");

  // Sync state when props are refreshed from server
  useEffect(() => {
    setLocalTables(tables);
  }, [tables]);

  useEffect(() => {
    setLocalVisits(visits);
  }, [visits]);

  const selectedTable = useCartStore((s) => s.selectedTable);
  const setSelectedTable = useCartStore((s) => s.setSelectedTable);

  const offlineOrders = useOfflineCartStore((s) => s.ordersQueue);

  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  // Merge online visits and offline orders keyed per table
  const mergedVisits = useMemo(() => {
    const visitMap = new Map<number, VisitSummary>();

    localVisits.forEach((v) => {
      visitMap.set(v.id, { ...v, orders: [...v.orders] });
    });

    (offlineOrders ?? []).forEach((offlineOrder, index) => {
      if (!offlineOrder.tableId) return;

      const summary = toOfflineOrderSummary(offlineOrder, index);

      // If the table already has an active online visit, attach the offline
      // order to it so the table card counts both sources.
      const existingVisit = Array.from(visitMap.values()).find(
        (visit) =>
          visit.tableId === offlineOrder.tableId && visit.endedAt === null
      );

      if (existingVisit) {
        existingVisit.orders.push(summary);
        return;
      }

      // Otherwise create or append to a table-specific negative visit id.
      const offlineVisitId = -Math.abs(Number(offlineOrder.tableId));
      const offlineVisit = visitMap.get(offlineVisitId);

      if (offlineVisit) {
        offlineVisit.orders.push(summary);
      } else {
        visitMap.set(offlineVisitId, {
          id: offlineVisitId,
          tableId: offlineOrder.tableId,
          status: "active",
          orders: [summary],
          endedAt: null,
        });
      }
    });

    return Array.from(visitMap.values());
  }, [localVisits, offlineOrders]);

  // Tables whose open visit is paid (settled but not released) or billing.
  // Counting table ids rather than visits keeps the summary honest even if a
  // legacy row duplicates a visit.
  const awaitingReleaseTableIds = useMemo(() => {
    const ids = new Set<number>();
    for (const visit of mergedVisits) {
      if (visit.endedAt || visit.status !== "paid") continue;
      if (typeof visit.tableId === "number" && visit.tableId > 0) {
        ids.add(visit.tableId);
      }
    }
    return ids;
  }, [mergedVisits]);

  const billingTableIds = useMemo(() => {
    const ids = new Set<number>();
    for (const visit of mergedVisits) {
      if (visit.endedAt || visit.status !== "billing") continue;
      if (typeof visit.tableId === "number" && visit.tableId > 0) {
        ids.add(visit.tableId);
      }
    }
    return ids;
  }, [mergedVisits]);

  // If the active filter runs out of matches (for example the last paid table
  // is released), fall back to the full board instead of an empty screen.
  useEffect(() => {
    if (tableFilter === "paid" && awaitingReleaseTableIds.size === 0) {
      setTableFilter("all");
    } else if (tableFilter === "billing" && billingTableIds.size === 0) {
      setTableFilter("all");
    }
  }, [tableFilter, awaitingReleaseTableIds, billingTableIds]);

  const visibleTables = useMemo(() => {
    if (tableFilter === "all") return localTables;
    const ids =
      tableFilter === "paid" ? awaitingReleaseTableIds : billingTableIds;
    return localTables.filter((table) => ids.has(table.id));
  }, [tableFilter, localTables, awaitingReleaseTableIds, billingTableIds]);

  // Update table status based on visits while preserving reserved status
  useEffect(() => {
    setLocalTables((prevTables) =>
      prevTables.map((table) => {
        const tableVisits = mergedVisits.filter((v) => v.tableId === table.id);
        const hasActiveVisit = tableVisits.some((v) => v.endedAt === null);

        if (hasActiveVisit) {
          return { ...table, status: "on_dine" };
        }
        if (table.status === "reserved") {
          return table;
        }
        return { ...table, status: "available" };
      })
    );
  }, [mergedVisits]);

  // Socket events
  useEffect(() => {
    if (!isConnected || !socket) return;

    const onOrderPlaced = (data: OrderPlacedPayload) => {
      const newOrder = data.order;
      if (!newOrder) return;

      setLocalVisits((prev) => upsertRealtimeOrder(prev, newOrder));
    };

    // `order-served` and `order-cancelled` omit the separate `status` field,
    // but every order event carries the authoritative order projection.
    const onOrderStatusUpdate = (data: OrderEventPayload) => {
      const updatedOrder = data.order;
      if (!updatedOrder) return;

      if (updatedOrder.status === "cancelled") {
        setLocalVisits((prev) =>
          prev.map((visit) => {
            if (visit.id !== updatedOrder.visitId) return visit;

            const remainingOrders = visit.orders.filter(
              (order) => order.id !== updatedOrder.id
            );

            return {
              ...visit,
              orders: remainingOrders,
              ...(remainingOrders.length === 0 && {
                endedAt: new Date().toISOString(),
              }),
            };
          })
        );
        return;
      }

      setLocalVisits((prev) => upsertRealtimeOrder(prev, updatedOrder));
    };

    const onVisitClosed = (data: VisitPayload) => {
      const visitId = data?.visit?.id;
      if (!visitId) return;

      setLocalVisits((prev) =>
        prev.map((v) =>
          v.id === visitId
            ? { ...v, endedAt: new Date().toISOString(), status: "closed" }
            : v
        )
      );
    };

    const onVisitPaid = (data: VisitPayload) => {
      const visit = data?.visit;
      if (!visit?.id) return;

      setLocalVisits((prev) =>
        prev.map((v) => (v.id === visit.id ? { ...v, ...visit } : v))
      );
    };

    socket.on("order-placed", onOrderPlaced);
    socket.on("order-status-update", onOrderStatusUpdate);
    socket.on("order-served", onOrderStatusUpdate);
    socket.on("order-cancelled", onOrderStatusUpdate);
    socket.on("visit-closed", onVisitClosed);
    socket.on("visit-paid", onVisitPaid);

    return () => {
      socket.off("order-placed", onOrderPlaced);
      socket.off("order-status-update", onOrderStatusUpdate);
      socket.off("order-served", onOrderStatusUpdate);
      socket.off("order-cancelled", onOrderStatusUpdate);
      socket.off("visit-closed", onVisitClosed);
      socket.off("visit-paid", onVisitPaid);
    };
  }, [isConnected, socket]);

  const handleSelect = (table: Table) => {
    if (selectedTable?.id === table.id) setSelectedTable(null);
    else setSelectedTable(table);
  };

  // The release request already succeeded, so drop the paid state immediately
  // instead of waiting for the socket round-trip.
  const handleVisitClosed = useCallback((visitId: number) => {
    setLocalVisits((prev) =>
      prev.map((visit) =>
        visit.id === visitId
          ? { ...visit, status: "closed", endedAt: new Date().toISOString() }
          : visit
      )
    );
  }, []);

  if (localTables.length === 0) {
    return (
      <div className="my-6 px-4">
        <SetupEmptyState
          icon={Armchair}
          title="No tables configured yet"
          description="There are no tables to open orders on. Ask your admin or manager to add your floor's tables from Setup → Tables."
          hint="Tables and their sections will appear here automatically once they are set up."
        />
      </div>
    );
  }

  const tablesBySection = visibleTables.reduce<Record<string, Table[]>>(
    (acc, table) => {
      const sectionName = table.section?.name || "";
      if (!acc[sectionName]) acc[sectionName] = [];
      acc[sectionName].push(table);
      return acc;
    },
    {}
  );

  return (
    <div className="my-6 px-4">
      <div
        className="mb-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter tables by payment state"
      >
        <button
          type="button"
          aria-pressed={tableFilter === "all"}
          onClick={() => setTableFilter("all")}
          className={`${FILTER_CHIP_BASE} ${filterChipClass(tableFilter === "all", "all")}`}
        >
          All tables
          <FilterCount
            value={localTables.length}
            active={tableFilter === "all"}
          />
        </button>
        <button
          type="button"
          aria-pressed={tableFilter === "paid"}
          onClick={() =>
            setTableFilter(tableFilter === "paid" ? "all" : "paid")
          }
          disabled={awaitingReleaseTableIds.size === 0}
          className={`${FILTER_CHIP_BASE} ${filterChipClass(
            tableFilter === "paid",
            "paid"
          )}`}
          title="Tables that are paid but not released yet"
        >
          <CheckCircle2 size={13} aria-hidden="true" />
          Awaiting release
          <FilterCount
            value={awaitingReleaseTableIds.size}
            active={tableFilter === "paid"}
          />
        </button>
        <button
          type="button"
          aria-pressed={tableFilter === "billing"}
          onClick={() =>
            setTableFilter(tableFilter === "billing" ? "all" : "billing")
          }
          disabled={billingTableIds.size === 0}
          className={`${FILTER_CHIP_BASE} ${filterChipClass(
            tableFilter === "billing",
            "billing"
          )}`}
          title="Tables whose bill is waiting on payment"
        >
          <ReceiptText size={13} aria-hidden="true" />
          Billing
          <FilterCount
            value={billingTableIds.size}
            active={tableFilter === "billing"}
          />
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-medium text-muted-foreground">
        <LegendItem dotClassName="bg-green-500" label="Available" />
        <LegendItem dotClassName="bg-blue-500" label="In use" />
        <LegendItem dotClassName="bg-amber-500" label="Billing — awaiting payment" />
        <LegendItem dotClassName="bg-emerald-600" label="Paid — release to reuse" />
        <LegendItem dotClassName="bg-red-500" label="Reserved" />
      </div>

      {visibleTables.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {tableFilter === "paid"
            ? "No tables are paid and awaiting release."
            : "No tables are billing right now."}
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(tablesBySection).map(([sectionName, sectionTables]) => (
            <div key={sectionName} className="border rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4 text-popover-foreground">
                {sectionName}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
                {sectionTables.map((table) => {
                  const tableVisits = mergedVisits.filter(
                    (v) => v.tableId === table.id
                  );

                  return (
                    <TableCard
                      key={table.id}
                      id={table.id}
                      name={table.name}
                      status={table.status}
                      shape={table.shape}
                      capacity={table.seats}
                      selected={selectedTable?.id === table.id}
                      visits={tableVisits}
                      onSelect={() => handleSelect(table)}
                      onVisitClosed={handleVisitClosed}
                      settings={settings}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
