import { Users } from "lucide-react";

const statusColors = {
  available: "bg-blue-100 text-blue-800",
  reserved: "bg-green-100 text-green-800",
  "on-dine": "bg-red-100 text-red-800",
};

export const TableCard = ({ id, seats, status }) => {
  return (
    <div className="flex flex-col items-center relative">
      {/* Table */}
      <div className={`w-32 h-20 rounded-md flex items-center justify-center text-sm font-semibold ${statusColors[status]} shadow-md`}>
        <div className="text-center">
          <p>Table #{id}</p>
          <div className="flex items-center justify-center text-xs mt-1 gap-1">
            <Users size={12} />
            {seats}
          </div>
        </div>
      </div>

      {/* Chairs (4 sides) */}
      <div className="absolute -top-6 flex justify-center w-full">
        <div className="w-4 h-4 bg-gray-300 rounded" />
      </div>
      <div className="absolute -bottom-6 flex justify-center w-full">
        <div className="w-4 h-4 bg-gray-300 rounded" />
      </div>
      <div className="absolute left-0 top-1/2 -translate-y-1/2">
        <div className="w-4 h-4 bg-gray-300 rounded" />
      </div>
      <div className="absolute right-0 top-1/2 -translate-y-1/2">
        <div className="w-4 h-4 bg-gray-300 rounded" />
      </div>
    </div>
  );
};
