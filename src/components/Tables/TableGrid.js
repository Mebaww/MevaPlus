import { TableCard } from "./TableCard";

export default function TableGrid() {
  const tables = [
    { id: 1, seats: 6, status: "reserved" },
    { id: 2, seats: 2, status: "on-dine" },
    { id: 3, seats: 2, status: "reserved" },
    { id: 4, seats: 4, status: "available" },
    { id: 5, seats: 6, status: "available" },
    { id: 6, seats: 2, status: "on-dine" },
    { id: 7, seats: 4, status: "reserved" },
    { id: 8, seats: 2, status: "available" },
    { id: 9, seats: 6, status: "reserved" },
    { id: 10, seats: 4, status: "available" },
    { id: 11, seats: 2, status: "on-dine" },
    { id: 12, seats: 6, status: "available" },
  ];
  return (
    <div className="grid grid-cols-3 gap-8 p-6">
      {tables.map((table) => (
        <TableCard key={table.id} {...table} />
      ))}
    </div>
  );
}
