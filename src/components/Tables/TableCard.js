import { Users } from "lucide-react";
import { FaChair } from "react-icons/fa";

const statusColors = {
  available: "bg-green-500",
  reserved: "bg-blue-500",
  "on-dine": "bg-red-500",
};

export default function TableCard({ id, orderId = null, status = "available", round = false }) {

  const statusColor = statusColors[status] || statusColors.available;
  const shape = round ? "rounded-full" : "rounded-lg";

  return (
    <div className="flex flex-col items-center justify-between w-28 sm:w-32 md:w-36 p-2 bg-white rounded-xl shadow border border-gray-200">
      {/* Table Graphic */}
      <div className="relative w-20 h-20 flex items-center justify-center bg-gray-100 text-sm font-semibold text-gray-800 shadow-inner">
        <div className={`w-full h-full ${shape} flex items-center justify-center`}>
          <div className="text-center">
            <p className="text-sm font-medium">T{id}</p>
            {orderId && (
              <p className="text-xs font-semibold text-gray-700">#{orderId}</p>
            )}
          </div>
        </div>
      </div>

      {/* Status bar */}
      <div className={`w-full h-2 mt-4 rounded ${statusColor}`} />
    </div>
  );
}
