"use client";

import TableCard from "./TableCard";
import { useCartStore } from "@/lib/store/cart";
import prisma from "@/lib/prisma";

export default  function TableGridClient({tables}) {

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
