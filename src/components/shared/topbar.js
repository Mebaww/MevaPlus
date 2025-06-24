"use client";

import React, { useEffect, useState } from "react";
import { Menu, Wifi } from "lucide-react";

const TopBar = ({ toggleSidebar }) => {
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
    <header className="w-full px-6 py-3 flex items-center justify-between">
      {/* Left Section */}
      <div className="flex items-center gap-4">
        <button
          onClick={toggleSidebar}
          className="text-primary hover:text-primary/80 transition"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="text-sm text-gray-700">
          <p className="font-medium">Welcome back 👋</p>
          <p className="text-xs text-gray-500">
            {date} • {time}
          </p>
        </div>
      </div>

      {/* Center Search */}
      <div className="flex-1 max-w-md mx-8">
        <input
          type="text"
          placeholder="Search product..."
          className="w-full px-4 py-2 text-sm rounded-lg bg-gray-100 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary transition"
        />
      </div>

      {/* Right Icons */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition">
          <Wifi className="w-5 h-5 text-primary" />
        </div>
      </div>
    </header>
  );
};

export default TopBar;
