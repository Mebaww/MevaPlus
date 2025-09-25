"use client";

import { useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { useCartStore } from "@/lib/store/cart";
import TableCard from "./TableCard";
import { useOfflineCartStore } from "@/lib/store/offlineCart";

export default function TableGridClient({ tables, visits }) {
  const [localTables, setLocalTables] = useState(tables);
  const [localVisits, setLocalVisits] = useState(visits);

  const selectedTable = useCartStore((s) => s.selectedTable);
  const setSelectedTable = useCartStore((s) => s.setSelectedTable);

  const offlineOrders = useOfflineCartStore((s) => s.ordersQueue);

  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  // Merge online visits and offline orders
  const mergedVisits = useMemo(() => {
    const offlineMapped = (offlineOrders ?? []).map((o) => ({
      id: o.offlineId,
      tableId: o.tableId,
      orders: [{ ...o, offline: true }],
    }));

    const combined = [...localVisits, ...offlineMapped];

    const visitMap = new Map();
    combined.forEach((v) => {
      if (visitMap.has(v.id)) {
        visitMap.get(v.id).orders.push(...v.orders);
      } else {
        visitMap.set(v.id, { ...v, orders: [...v.orders] });
      }
    });

    return Array.from(visitMap.values());
  }, [localVisits, offlineOrders]);

  // Update table status based on visits and offline orders
  useEffect(() => {
    setLocalTables((prevTables) =>
      prevTables.map((table) => {
        const hasActiveOrders = mergedVisits.some(
          (v) =>
            v.tableId === table.id &&
            v.orders.some(
              (o) => o.status !== "completed" && o.status !== "cancelled"
            )
        );
        return { ...table, status: hasActiveOrders ? "on_dine" : "available" };
      })
    );
  }, [mergedVisits]);

  // Socket events
  useEffect(() => {
    if (!isConnected) return;

    const onOrderPlaced = (data) => {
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
              id: newOrder.visitId,
              tableId: newOrder.tableId,
              orders: [newOrder],
            },
          ];
        }
      });
    };

    const onOrderStatusUpdate = (data) => {
      const updatedOrder = data?.order;
      if (!updatedOrder) return;

      let tableToUpdate = null;

      setLocalVisits((prev) =>
        prev.map((v) => {
          const updatedOrders = v.orders.map((o) =>
            o.id === updatedOrder.id ? updatedOrder : o
          );

          if (v.id === updatedOrder.visitId) {
            const hasActive = updatedOrders.some(
              (o) => o.status !== "completed" && o.status !== "cancelled"
            );
            if (!hasActive) tableToUpdate = v.tableId;
          }

          return { ...v, orders: updatedOrders };
        })
      );

      if (tableToUpdate) {
        setLocalTables((prev) =>
          prev.map((t) =>
            t.id === tableToUpdate ? { ...t, status: "available" } : t
          )
        );
      }
    };

    socket.on("order-placed", onOrderPlaced);
    socket.on("order-status-update", onOrderStatusUpdate);

    return () => {
      socket.off("order-placed", onOrderPlaced);
      socket.off("order-status-update", onOrderStatusUpdate);
    };
  }, [isConnected, socket]);

  const handleSelect = (table) => {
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

  const tablesBySection = localTables.reduce((acc, table) => {
    const sectionName = table.section?.name || "";
    if (!acc[sectionName]) acc[sectionName] = [];
    acc[sectionName].push(table);
    return acc;
  }, {});

return (
  <div className="space-y-8 my-6 px-4">
    {Object.entries(tablesBySection).map(([sectionName, sectionTables]) => (
      <div 
        key={sectionName}
        // Add a border and padding to the section container
        className="border rounded-lg p-4"
      >
        <h3 className="text-lg font-semibold mb-4 text-popover-foreground">
          {sectionName}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
          {sectionTables.map((table) => {
            const tableVisits = mergedVisits.filter(
              (v) => v.tableId === table.id
            );
            const activeVisit = tableVisits[0] ?? null;
            const activeOrders = activeVisit?.orders ?? [];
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
                activeVisit={activeVisit}
                activeOrders={activeOrders}
                onSelect={() => handleSelect(table)}
              />
            );
          })}
        </div>
      </div>
    ))}
  </div>
);
}
