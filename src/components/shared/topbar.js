"use client";
import React from "react";
import { Menu } from "lucide-react";
import OngoingOrders from "@/components/Home/orders/onGoingOrders";

const TopBar = ({ toggleSidebar }) => {
  const sampleOrders = [
    {
      table: 3,
      items: ["Doro Wat", "Kitfo"],
      time: new Date(Date.now() - 3 * 60000),
    },
    {
      table: 1,
      items: ["Shiro"],
      time: new Date(Date.now() - 9 * 60000),
    },
    {
      table: 5,
      items: ["Tibs", "Injera"],
      time: new Date(Date.now() - 12 * 60000),
    },
  ];

  return (
    <div className="flex items-center gap-4 px-2 py-3 h-[50px] bg-white mx-4 rounded-b-2xl ">
      {/* Sidebar Toggle */}
      <button
        onClick={toggleSidebar}
        className="p-2 rounded-md hover:bg-primary hover:text-white transition"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Search */}
      <input
        type="text"
        placeholder="Search product..."
        className="px-3 py-1.5 rounded-md text-sm bg-gray-100 outline-none w-64 shadow-inner"
      />

      {/* Ongoing Orders */}
      <div className="flex-1 overflow-x-auto whitespace-nowrap scrollbar-hide pl-2">
        <OngoingOrders orders={sampleOrders} />
      </div>
    </div>
  );
};

export default TopBar;
