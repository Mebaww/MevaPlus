"use client";

import { useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { useCartStore } from "@/lib/store/cart";
import TableCard from "./TableCard";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import {
  OrderSummary,
  RestaurantSettingsSummary,
  Table,
  VisitSummary,
} from "@/types/pos";
import type {
  OrderPlacedPayload,
  OrderStatusUpdatePayload,
  VisitPayload,
} from "@/types/socket";

interface TableGridClientProps {
  tables: Table[];
  visits: VisitSummary[];
  settings?: RestaurantSettingsSummary;
}

export default function TableGridClient({
  tables,
  visits,
  settings,
}: TableGridClientProps) {
  const [localTables, setLocalTables] = useState<Table[]>(tables);
  const [localVisits, setLocalVisits] = useState<VisitSummary[]>(visits);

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

    (offlineOrders ?? []).forEach((o) => {
      if (!o.tableId) return;

      // If the table already has an active online visit, attach the offline order to it
      const existingVisit = Array.from(visitMap.values()).find(
        (v) => v.tableId === o.tableId && v.endedAt === null
      );

      if (existingVisit) {
        existingVisit.orders.push(o as unknown as OrderSummary);
      } else {
        // Otherwise create or append to a table-specific negative visit ID
        const offlineVisitId = -Math.abs(Number(o.tableId));
        if (visitMap.has(offlineVisitId)) {
          visitMap.get(offlineVisitId)!.orders.push(o as unknown as OrderSummary);
        } else {
          visitMap.set(offlineVisitId, {
            id: offlineVisitId,
            tableId: o.tableId,
            status: "active",
            orders: [o as unknown as OrderSummary],
            endedAt: null,
          });
        }
      }
    });

    return Array.from(visitMap.values());
  }, [localVisits, offlineOrders]);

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
      const newOrder = data?.order;
      if (!newOrder) return;

      setLocalVisits((prev) => {
        const visitExists = prev.find((v) => v.id === newOrder.visitId);
        if (visitExists) {
          return prev.map((v) =>
            v.id === newOrder.visitId
              ? { ...v, orders: [...v.orders, newOrder] }
              : v
          );
        } else {
          return [
            ...prev,
            {
              id: newOrder.visitId ?? 0,
              tableId: newOrder.tableId ?? 0,
              status: "active",
              orders: [newOrder],
              endedAt: null,
            },
          ];
        }
      });
    };

    const onOrderStatusUpdate = (data: OrderStatusUpdatePayload) => {
      const updatedOrder = data?.order;
      if (!updatedOrder) return;

      setLocalVisits((prev) =>
        prev.map((v) => {
          if (v.id === updatedOrder.visitId) {
            if (updatedOrder.status === "cancelled") {
              const filteredOrders = v.orders.filter(
                (o) => o.id !== updatedOrder.id
              );
              return {
                ...v,
                orders: filteredOrders,
                ...(filteredOrders.length === 0 && {
                  endedAt: new Date().toISOString(),
                }),
              };
            } else {
              const updatedOrders = v.orders.map((o) =>
                o.id === updatedOrder.id ? updatedOrder : o
              );
              return { ...v, orders: updatedOrders };
            }
          }
          return v;
        })
      );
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
        prev.map((v) =>
          v.id === visit.id ? { ...v, ...visit, status: "paid" } : v
        )
      );
    };

    socket.on("order-placed", onOrderPlaced);
    socket.on("order-status-update", onOrderStatusUpdate);
    socket.on("visit-closed", onVisitClosed);
    socket.on("visit-paid", onVisitPaid);

    return () => {
      socket.off("order-placed", onOrderPlaced);
      socket.off("order-status-update", onOrderStatusUpdate);
      socket.off("visit-closed", onVisitClosed);
      socket.off("visit-paid", onVisitPaid);
    };
  }, [isConnected, socket]);

  const handleSelect = (table: Table) => {
    if (selectedTable?.id === table.id) setSelectedTable(null);
    else setSelectedTable(table);
  };

  if (localTables.length === 0) {
    return (
      <div className="flex flex-col items-center h-full justify-center p-8 text-center text-muted-foreground">
        <h2 className="text-xl font-semibold">No Tables Found</h2>
        <p className="mt-2 text-sm">
          Please create a new table from the management dashboard.
        </p>
      </div>
    );
  }

  const tablesBySection = localTables.reduce<Record<string, Table[]>>(
    (acc, table) => {
      const sectionName = table.section?.name || "";
      if (!acc[sectionName]) acc[sectionName] = [];
      acc[sectionName].push(table);
      return acc;
    },
    {}
  );

  return (
    <div className="space-y-8 my-6 px-4">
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
                  settings={settings}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
