"use client";

import { useCartStore } from "@/lib/store/cart";
import TableCard from "./TableCard";
import React from "react";

export default function TableGridClient({ tables, visits }) {
  const setSelectedTable = useCartStore((s) => s.setSelectedTable);
  const selectedTable = useCartStore((s) => s.selectedTable);

  const handleSelect = (table) => {
    if (selectedTable?.id === table.id) {
      setSelectedTable(null);
    } else {
      setSelectedTable(table);
    }
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 mt-6 px-4">
      {tables.map((table) => {
        // Find active visit for this table
        const tableVisits = visits.filter((visit) => visit.tableId === table.id);

        
        const activeVisit = tableVisits[0] ?? null;

        // From activeVisit, get all orders (could be multiple)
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
            visits={tableVisits}           // pass all visits for the table
            activeVisit={activeVisit}      // pass the current active visit (optional)
            activeOrders={activeOrders}    // pass all active orders for that visit
            onSelect={() => handleSelect(table)}
          />
        );
      })}
    </div>
  );
}
