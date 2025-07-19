"use client";

import { useCartStore } from "@/lib/store/cart";
import TableCard from "./TableCard";
import React from "react";

export default function TableGridClient({ tables }) {
  // Use setSelectedTable if you consolidated your store actions
  const setSelectedTable = useCartStore((s) => s.setSelectedTable); 
  const selectedTable = useCartStore((s) => s.selectedTable);

  const handleSelect = (table) => {
    // Rely on TableCard's internal logic for status check.
    // This function will only be called by TableCard if it's 'available'.
    if (selectedTable?.id === table.id) {
      setSelectedTable(null); // Deselect if already selected
    } else {
      setSelectedTable(table); // Select the table
    }
  };
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 mt-6 px-4">
      {tables.map((table) => {
        const activeOrder = table.orders?.[0] ?? null;
        const firstDish = activeOrder?.items?.[0]?.dish ?? null;
        console.log("tableGridClient", activeOrder);
        
        return (
          <TableCard
            key={table.id}
            id={table.id}
            name={table.name}
            orderId={activeOrder?.id ?? null} 
            status={table.status || "available"} 
            shape={table.shape || "square"}
            capacity={table.seats}
            selected={selectedTable?.id === table.id}
            dish={firstDish}
            order={activeOrder}
            // Pass the handler directly. TableCard will decide whether to call it.
            onSelect={() => handleSelect(table)} 
          />
        );
      })}
    </div>
  );
}