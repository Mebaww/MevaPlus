export default function TableCard({
  id,
  orderId = null,
  status = "available",
  round = false,
  onSelect,
}) {
  const statusColor = statusColors[status] || statusColors.available;
  const shape = round ? "rounded-full" : "rounded-md";

  return (
    <div
      onClick={() => onSelect && onSelect({ id, orderId })}
      className="cursor-pointer flex flex-col items-center justify-between w-24 sm:w-28 md:w-32 p-2 bg-white rounded-xl shadow border border-gray-200 hover:shadow-md transition"
    >
      <div className={`w-20 h-20 bg-gray-200 ${shape} flex items-center justify-center`}>
        <div className="text-center text-sm font-semibold text-gray-800">
          <p>T{id}</p>
          {orderId && <p className="text-xs font-semibold text-gray-700">#{orderId}</p>}
        </div>
      </div>
      <div className={`w-full h-2 mt-3 rounded ${statusColor}`} />
    </div>
  );
}
const statusColors = {
  available: "bg-green-500",
  reserved: "bg-blue-500",
  "on-dine": "bg-red-500",
};