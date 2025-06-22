"use client";

import {
  HandPlatter,
  TableIcon,
  Truck,
  LogOut,
  UserCircle2,
} from "lucide-react";
import { useState } from "react";

export default function Sidebar({ visible = true }) {
  if (!visible) return null;
  const [active, setActive] = useState("Menu");

  const items = [
    { label: "Menu", icon: HandPlatter },
    { label: "Table", icon: TableIcon },
    { label: "Delivery", icon: Truck },
  ];

  return (
    <aside className=" bg-white h-screen shadow-md flex flex-col justify-between px-3 py-8">
      {/* Top: Logo */}
      <div>
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
            <UserCircle2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-primary">Meva Cafe</h2>
            <p className="text-xs text-gray-400">POS System</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-4">
          {items.map(({ label, icon: Icon }) => {
            const isActive = active === label;
            return (
              <button
                key={label}
                onClick={() => setActive(label)}
                className={`
                  flex items-center gap-4 w-full text-left px-4 py-3 rounded-4xl transition
                  ${isActive
                    ? "bg-primary text-white shadow-md"
                    : "text-gray-600 hover:bg-primary/10 hover:text-primary"}
                `}
              >
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? "text-white" : "text-gray-600"
                  }`}
                />
                <span className="text-sm font-medium">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Quick Switch */}
      <div className="border-t pt-4">
        <p className="text-xs text-gray-400 mb-2">Quick Switch</p>
        <div className="flex items-center justify-between gap-3 bg-gray-100 p-3 rounded-xl hover:bg-gray-200 transition">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gray-300" />
            <span className="text-sm font-medium text-gray-700">Waiter A</span>
          </div>
          <LogOut className="w-4 h-4 text-primary" />
        </div>
      </div>
    </aside>
  );
}
