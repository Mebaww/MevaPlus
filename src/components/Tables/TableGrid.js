import TableCard from "./TableCard";

export default function TableGrid() {
const tables = [
  { id: 43, status: "available" },
  { id: 45, status: "reserved", orderId: 457841, round: true },
  { id: 46, status: "available" },
  { id: 47, status: "on-dine", orderId: 457875 },
  { id: 51, status: "on-dine", orderId: 457894, round: true },
  { id: 52, status: "available" },
];

  return (
    <div className="grid grid-cols-3 gap-8 p-6">
      {tables.map((table) => (
        <TableCard key={table.id} {...table} />
      ))}
    </div>
  );
}
