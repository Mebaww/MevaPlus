"use client";
import React, { useEffect, useState } from "react";

const getTimeColor = (minutes) => {
  if (minutes < 5) return "bg-green-100 text-green-800";
  if (minutes < 10) return "bg-yellow-100 text-yellow-800";
  return "bg-red-100 text-red-800";
};

const OngoingOrders = ({ orders }) => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex gap-2 items-center">
      {orders.map((order, index) => {
        const minutes = Math.floor((now - new Date(order.time)) / 60000);
        const colorClass = getTimeColor(minutes);

        return (
          <div
            key={index}
            className={`inline-block px-3 py-1 text-xs font-medium rounded-full ${colorClass} border shadow-sm`}
          >
            🪑 {order.table} • 🍽 {order.items.join(", ")} • ⏱ {minutes} min
          </div>
        );
      })}
    </div>
  );
};

export default OngoingOrders;
