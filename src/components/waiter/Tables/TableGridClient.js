"use client";

import TableCard from "./TableCard";
import { useCartStore } from "@/lib/store/cart";

export default function TableGridClient({ tables }) {
  const assignTable = useCartStore((s) => s.assignTable);
  const selectedTable = useCartStore((s) => s.selectedTable);

  const handleSelect = (table) => {
    if (selectedTable?.id === table.id) {
      assignTable(null); 
    } else {
      assignTable(table);
    }
  };
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3  md:grid-cols-4 gap-6 mt-6 px-4">
      {tables.map((table) => {
  const dish = table.orders?.[0]?.items?.[0]?.dish ?? null;
  return (
    <TableCard
      key={table.id}
      id={table.id}
      name={table.name}
      orderId={table.orderId}
      status={table.status || "available"}
      shape={table.shape || "square"}
      capacity={table.seats}
      selectedTableId={selectedTable}
      dish={dish}
      onSelect={() => handleSelect(table)}
    />
  );
})}
    </div>
  );
}
