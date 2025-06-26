"use client";

import React, { useEffect, useState } from "react";
import {
  UtensilsCrossed,
  ListOrdered,
  Clock,
  ChevronRight,
} from "lucide-react"; // Import new icons

// Helper functions for dynamic colors - unchanged, but optimized for readability
const getTimeColor = (minutes) => {
  if (minutes < 5)
    return "bg-emerald-50 text-emerald-700 border border-emerald-200"; // Use emerald for green
  if (minutes < 10) return "bg-amber-50 text-amber-700 border border-amber-200"; // Use amber for yellow
  return "bg-red-50 text-red-700 border border-red-200"; // Use red for critical
};

const getStatusColor = (status) => {
  switch (status) {
    case "Completed":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "Pending":
      return "bg-amber-100 text-amber-800 border border-amber-200";
    case "Cancelled":
      return "bg-gray-100 text-gray-600 border border-gray-200";
    case "In Progress": // Assuming this is the default status for ongoing
      return "bg-blue-100 text-blue-800 border border-blue-200"; // Changed default to blue
    default:
      return "bg-gray-100 text-gray-700 border border-gray-200";
  }
};

const OngoingOrders = ({ orders }) => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    // Update time every 30 seconds for a smoother feel without excessive re-renders
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="px-6 py-2">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-gray-800">Order Queue</h1>
        <button className="flex items-center text-primary font-semibold text-sm hover:underline hover:text-primary-dark transition-colors">
          See All <ChevronRight className="w-4 h-4 ml-1" />
        </button>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
        {orders.map((order, index) => {
          const minutes = Math.floor((now - new Date(order.time)) / 60000);
          return (
            <div
              key={index}
              className="min-w-[220px] max-w-[220px] bg-white shadow-lg rounded-xl p-4 text-sm flex flex-col justify-between
                         hover:scale-[1.02] hover:shadow-xl transition-all duration-300 ease-in-out border border-gray-100 cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <span
                  className={`px-3 py-1 text-xs font-semibold rounded-full self-start ${getStatusColor(
                    order.status
                  )}`}
                >
                  {order.status}
                </span>
              </div>
              <div className="flex flex-col gap-2 mb-3">
                <div className="flex items-center text-gray-800 font-bold text-lg">
                  {" "}
                  {/* Larger and bolder table number */}
                  <UtensilsCrossed className="w-5 h-5 mr-2 text-primary" />{" "}
                  {/* Table icon */}
                  Table #{order.table}
                </div>
                <div className="flex items-center text-gray-600 text-sm">
                  {" "}
                  {/* Refined item count text */}
                  <ListOrdered className="w-4 h-4 mr-2 text-gray-400" />{" "}
                  {/* Items icon */}
                  {order.items.length}{" "}
                  {order.items.length === 1 ? "item" : "items"}
                </div>
              </div>
              <div
                className={`flex items-center w-max text-xs font-bold px-3 py-1 rounded-full ${getTimeColor(
                  minutes
                )}`}
              >
                <Clock className="w-4 h-4 mr-1" />
                {minutes} min ago
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default OngoingOrders;
