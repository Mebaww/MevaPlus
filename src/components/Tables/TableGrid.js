"use client";

import TableCard from "./TableCard";
import { useCartStore } from "@/lib/store/cart";

const tables = [
  { id: "43", status: "available" },
  { id: "45", status: "reserved", orderId: "457841", round: true },
  { id: "47", status: "on-dine", orderId: "457875" },
  { id: "52", status: "available" },
  { id: "53", status: "available", round: true },
];

export default function TableGrid() {
  const assignTable = useCartStore((s) => s.assignTable);
  const selectedTable = useCartStore((s) => s.selectedTable);

  const handleSelect = (table) => {
    if (selectedTable === table.id) {
      assignTable(null); // unselect if same table tapped
    } else {
      assignTable(table.id);
    }
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4 px-4">
      {tables.map((table) => (
        <TableCard
          key={table.id}
          {...table}
          selectedTableId={selectedTable}
          onSelect={() => handleSelect(table)}
        />
      ))}
    </div>
  );
}
