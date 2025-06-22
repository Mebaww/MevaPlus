"use client";
import React from "react";
import { Menu, RefreshCcw, Wifi } from "lucide-react";

const TopBar = ({ toggleSidebar }) => {
  return (
    <div className="flex justify-between mt-5 gap-5 rounded-xl items-center px-6 py-2">
      <div className="flex items-center shadow-2xl rounded-xl bg-white">
        <button
          onClick={toggleSidebar}  // use toggleSidebar prop here
          className="p-2 rounded-md hover:bg-primary hover:text-white transition cursor-pointer"
        >
          <Menu className="w-6 h-6  hover:text-white transition-transform" />
        </button>
      </div>
    <input
  type="text"
  placeholder="Search Product here"
  className="flex-grow flex px-4 py-2 rounded-lg text-sm bg-white shadow-sm outline-none"
/>

  <div className="flex gap-4">
      <div className="flex items-center p-1 bg-white rounded-xl cursor-pointer">
        <RefreshCcw className="text-primary" />
      </div>
      <div className="flex items-center p-1 bg-white rounded-xl cursor-pointer">
        <Wifi className="text-primary" />
      </div>
    </div>
  </div>
  );
};

export default TopBar;
