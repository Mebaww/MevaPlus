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
      endedAt: null, // Offline orders always belong to an open visit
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

  // Update table status based on visits (visit must be open to block table)
  useEffect(() => {
    setLocalTables((prevTables) =>
      prevTables.map((table) => {
        const tableVisits = mergedVisits.filter((v) => v.tableId === table.id);

        // Table is busy if any visit is still open (endedAt === null)
        const hasActiveVisit = tableVisits.some((v) => v.endedAt === null);

        return { ...table, status: hasActiveVisit ? "on_dine" : "available" };
      })
    );
  }, [mergedVisits]);

  // Socket events - UPDATED VERSION
  useEffect(() => {
    if (!isConnected || !socket) return;

    console.log("Setting up socket listeners for TableGridClient");

    const onOrderPlaced = (data) => {
      const newOrder = data?.order;
      if (!newOrder) return;

      console.log("Order placed event received:", newOrder);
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
              endedAt: null,
            },
          ];
        }
      });
    };

    const onOrderStatusUpdate = (data) => {
      console.log("Order status update event received via socket", data);
      const updatedOrder = data?.order;
      if (!updatedOrder) return;

      setLocalVisits((prev) =>
        prev.map((v) => {
          if (v.id === updatedOrder.visitId) {
            const updatedOrders = v.orders.map((o) =>
              o.id === updatedOrder.id ? updatedOrder : o
            );

            // Do NOT mark table available yet; table depends on visit.endedAt
            return { ...v, orders: updatedOrders };
          }
          return v;
        })
      );
    };

    const onVisitClosed = (data) => {
      console.log("📥 Received visit-closed event:", data);

      // ✅ Handle both visitId and full visit object
      const visitId = data?.visitId || data?.visit?.id;

      if (!visitId) {
        console.error("❌ No visitId found in visit-closed event:", data);
        return;
      }

      console.log(`🔄 Processing visit-closed for visitId: ${visitId}`);

      // Update the visit to mark it as ended
      setLocalVisits((prev) =>
        prev.map((v) =>
          v.id === visitId ? { ...v, endedAt: new Date().toISOString() } : v
        )
      );

      // Update table status immediately
      setLocalTables((prevTables) =>
        prevTables.map((table) => {
          const hasThisVisit = mergedVisits.some(
            (v) => v.id === visitId && v.tableId === table.id
          );
          if (hasThisVisit) {
            console.log(` Marking table ${table.id} as available`);
            return { ...table, status: "available" };
          }
          return table;
        })
      );
    };

    // Handle visit-paid events
    const onVisitPaid = (data) => {
      console.log("💰 Received visit-paid event:", data);
      
      const visit = data?.visit;
      if (!visit?.id) {
        console.error("❌ No visit found in visit-paid event:", data);
        return;
      }

      console.log(`🔄 Processing visit-paid for visitId: ${visit.id}`);

      // Update the visit status to paid
      setLocalVisits((prev) =>
        prev.map((v) =>
          v.id === visit.id ? { ...v, ...visit, status: "paid" } : v
        )
      );

      // Note: Table status remains "on_dine" until visit is closed/released
      console.log(` Updated visit ${visit.id} status to paid`);
    };

    // Register all event listeners
    socket.on("order-placed", onOrderPlaced);
    socket.on("order-status-update", onOrderStatusUpdate);
    socket.on("visit-closed", onVisitClosed);
    socket.on("visit-paid", onVisitPaid); //  Register the new listener

    // Cleanup function
    return () => {
      console.log("Cleaning up socket listeners for TableGridClient");
      socket.off("order-placed", onOrderPlaced);
      socket.off("order-status-update", onOrderStatusUpdate);
      socket.off("visit-closed", onVisitClosed);
      socket.off("visit-paid", onVisitPaid); // Clean up the new listener
    };
  }, [isConnected, socket, mergedVisits]);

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
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}