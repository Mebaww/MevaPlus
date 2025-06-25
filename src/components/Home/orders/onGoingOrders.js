"use client";

import React, { useEffect, useState } from "react";

const getTimeColor = (minutes) => {
  if (minutes < 5) return "bg-green-100 text-green-700";
  if (minutes < 10) return "bg-yellow-100 text-yellow-700";
  return "bg-red-100 text-red-700";
};

const getStatusColor = (status) => {
  switch (status) {
    case "Completed":
      return "bg-green-100 text-green-700";
    case "Pending":
      return "bg-yellow-100 text-yellow-700";
    case "Cancelled":
      return "bg-gray-100 text-gray-500";
    default:
      return "bg-blue-100 text-blue-700";
  }
};

const OngoingOrders = ({ orders }) => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="px-6">
      <div className="flex justify-between">
 <h1 className="text-xl font-semibold text-primary">Order Queque</h1>
  <button className="text-primary font-semibold">See All</button>
      </div>
     
      <div className="flex gap-3 overflow-x-auto py-2">
        {orders.map((order, index) => {
          const minutes = Math.floor((now - new Date(order.time)) / 60000);
          return (
            <div
              key={index}
              className="min-w-[160px] bg-white shadow-md rounded-xl px-2 py-1.5 text-xs flex flex-col gap-1"
            >
              {/* Status chip */}
              <span
                className={`px-2 py-0.5 text-[10px] rounded-full self-start font-medium ${getStatusColor(
                  order.status
                )}`}
              >
                {order.status}
              </span>

              {/* Table & Items */}
              <div className="text-gray-700 font-semibold">
                Table #{order.table}
              </div>
              <div className="text-gray-500 text-[11px]">
                Items: {order.items.length}
              </div>

              {/* Time */}
              <div
                className={`mt-1 w-max text-[11px] font-medium px-2 py-0.5 rounded-full ${getTimeColor(
                  minutes
                )}`}
              >
                {minutes} min
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default OngoingOrders;
