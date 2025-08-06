// TableGridClient.js
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { useCartStore } from "@/lib/store/cart";
import TableCard from "./TableCard";

export default function TableGridClient({ tables, visits }) {
  // Use local state to manage the data.
  const [localTables, setLocalTables] = useState(tables);
  const [localVisits, setLocalVisits] = useState(visits);
  
  const setSelectedTable = useCartStore((s) => s.setSelectedTable);
  const selectedTable = useCartStore((s) => s.selectedTable);
  const { data: session } = useSession();
  const businessId = session?.user?.businessId;
  const { socket, isConnected } = useSocket(businessId);

  useEffect(() => {
    if (!isConnected) {
      console.log("Waiting for socket connection...");
      return;
    }

    console.log("✅ TableGridClient Connected to socket:", socket.id);

    // Listener for when a new order is placed
    const onOrderPlaced = (data) => {
      const newOrder = data?.order;
      if (!newOrder) {
        console.error("Order placed event received without valid order data:", data);
        return;
      }
      
      console.log("Received new order via socket:", newOrder);
      const updatedTableId = newOrder.tableId;

      // Robustly update the local visits state with the new order
      setLocalVisits((prevVisits) => {
        const existingVisit = prevVisits.find((visit) => visit.id === newOrder.visitId);

        if (existingVisit) {
          // If the visit already exists, add the new order to it
          return prevVisits.map((visit) =>
            visit.id === newOrder.visitId
              ? { ...visit, orders: [...visit.orders, newOrder] }
              : visit
          );
        } else {
          // This is a brand new visit. Create a new one and add it to the state.
          const newVisit = {
            id: newOrder.visitId,
            tableId: newOrder.tableId,
            orders: [newOrder],
            // Add other visit properties if available in the order payload
          };
          return [...prevVisits, newVisit];
        }
      });
      
      // Update the table status to 'on_dine'
      setLocalTables((prevTables) => {
        return prevTables.map((table) => {
          if (table.id === updatedTableId) {
            return { ...table, status: "on_dine" };
          }
          return table;
        });
      });
    };
    
    // Listener for when an order's status is updated (e.g., completed or cancelled)
    const onOrderStatusUpdate = (data) => {
      const updatedOrder = data?.order;
      if (!updatedOrder) {
        console.error("Order status update event received without valid order data:", data);
        return;
      }

      console.log("Received order status update via socket:", updatedOrder);
      
      let tableToUpdate = null; // Track which table needs its status potentially changed

      setLocalVisits(prevVisits => {
        return prevVisits.map(visit => {
          const updatedOrders = visit.orders.map(order => 
              order.id === updatedOrder.id ? updatedOrder : order
          );
          // Check if this was the last pending order in the visit
          if (visit.id === updatedOrder.visitId) {
            const hasPendingOrders = updatedOrders.some(order => order.status === "pending");
            if (!hasPendingOrders) {
                // If there are no more pending orders, the table might become "available"
                tableToUpdate = visit.tableId;
            }
          }
          return { ...visit, orders: updatedOrders };
        });
      });

      // Update the table status if necessary
      if (tableToUpdate) {
        setLocalTables(prevTables => {
          return prevTables.map(table => {
            if (table.id === tableToUpdate) {
              return { ...table, status: "available" };
            }
            return table;
          });
        });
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
    if (selectedTable?.id === table.id) {
      setSelectedTable(null);
    } else {
      setSelectedTable(table);
    }
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 mt-6 px-4">
      {localTables.map((table) => {
        const tableVisits = localVisits.filter((visit) => visit.tableId === table.id);
        const activeVisit = tableVisits[0] ?? null;
        const activeOrders = activeVisit?.orders ?? [];

        return (
          <TableCard
            key={table.id}
            id={table.id}
            name={table.name}
            status={table.status || "available"}
            shape={table.shape || "square"}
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
  );
}