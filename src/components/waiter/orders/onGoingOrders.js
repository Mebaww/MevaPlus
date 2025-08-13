"use client";

import React, { useEffect, useState } from "react";
import {
  UtensilsCrossed,
  ListOrdered,
  Clock,
  ChevronRight,
} from "lucide-react";
import { MdDeliveryDining } from "react-icons/md";
const getTimeColor = (minutes) => {
  if (minutes < 5)
    return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (minutes < 10) return "bg-amber-50 text-amber-700 border border-amber-200";
  return "bg-red-50 text-red-700 border border-red-200";
};

const getStatusColor = (status) => {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800 border border-emerald-200";
    case "pending":
      return "bg-amber-100 text-amber-800 border border-amber-200";
    case "cancelled":
      return "bg-gray-100 text-gray-600 border border-gray-200";
    case "preparing":
      return "bg-blue-100 text-blue-800 border border-blue-200";
    default:
      return "bg-card text-card-foreground border border-gray-200";
  }
};

const OngoingOrders = ({ orders }) => {
  const [now, setNow] = useState(Date.now());

 useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  if (!orders || orders.length === 0) return null;

  return (
    <div className="px-4 py-2">
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-lg font-semibold text-foreground">Order Queue</h1>
        <button className="flex items-center text-primary font-medium text-xs hover:underline hover:text-primary-dark">
          See All <ChevronRight className="w-3 h-3 ml-1" />
        </button>
      </div>
      
      <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
          {orders.map((order, index) => {
          const minutes = Math.floor((now - new Date(order.createdAt)) / 60000);
          return (
            <div
              key={index}
              className="min-w-[200px] max-w-[220px] bg-card shadow-sm rounded-xl px-3 py-2 text-sm flex flex-col justify-between border  hover:shadow-md hover:scale-[1.01] transition-all"
            >
              {/* Top: Status + Time */}
              <div className="flex justify-between items-center mb-2">
                <span
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${getStatusColor(
                    order.status
                  )}`}
                >
                  {order.status}
                </span>
                <div
                  className={`flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full ${getTimeColor(
                    minutes
                  )}`}
                >
                  <Clock className="w-3.5 h-3.5 mr-1" />
                  {minutes}m
                </div>
              </div>

              {/* Info */}
              <div className="space-y-1">
                <div className="flex items-center text-muted-foreground font-semibold text-base">
                  {order.type == "dine_in" ? (
                    <div className="flex items-center">
                      <UtensilsCrossed className="w-4 h-4 mr-1 text-primary" />
                      Table #{order?.table?.name}
                    </div>
                  ) : (
                    <div className="flex items-center">
                      <MdDeliveryDining
                        size={22}
                        className=" mr-1 text-primary"
                      />
                    <span className="text-card-foreground">Delivery</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center text-muted-foreground text-xs">
                  <ListOrdered className="w-3.5 h-3.5 mr-1 text-muted-foreground" />
                  Items: {order._count?.items ?? order.items?.length ?? 0}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default OngoingOrders;
