"use client";

import React, { useEffect, useState } from "react";
import { Bell, CircleUserRound, Menu } from "lucide-react";

const TopBar = ({ toggleSidebar, user }) => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const time = currentTime.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const date = currentTime.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <header className=" px-2 py-3 flex items-center justify-between  shadow-s rounded-b-xl">
      {/* Left Section */}
      <div className="flex items-center gap-4">
        <button
          onClick={toggleSidebar}
          className="text-black shadow-md hover:opacity-90 sm:hidden md:block transition p-2 bg-white rounded-full"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="text-sm text-gray-800 leading-tight">
          <p className="font-semibold">Welcome back 👋</p>
          <p className="text-xs text-gray-500">
            {date} • {time}
          </p>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-4">
        <button className="relative p-2 bg-white  rounded-full shadow-md hover:bg-gray-100 transition">
          <Bell className="w-5 h-5 text-gray-700" />
          {/* You can add notification badge here */}
        </button>
        <div className="flex items-center gap-2 bg-white  rounded-xl px-3 py-1 shadow-md hover:bg-gray-50 transition">
          <CircleUserRound className="w-6 h-6 text-primary" />
          <div className="text-sm leading-tight">
            <p className="font-medium text-gray-800">{user.name || "N/A"}</p>
            <p className="text-xs text-gray-500">{user.role || "N/A"}</p>
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
