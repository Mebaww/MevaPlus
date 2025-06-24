"use client";

import {
  HandPlatter,
  Table2,
  Truck,
  Settings,
} from "lucide-react";
import { useState } from "react";

export default function BottomNavBar({ visible = true }) {
  if (!visible) return null;

  const [active, setActive] = useState("Menu");

  const items = [
    { label: "Menu", icon: HandPlatter },
    { label: "Table", icon: Table2 },
    { label: "Delivery", icon: Truck },
    { label: "Settings", icon: Settings },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t shadow-md flex justify-around items-center py-2 px-3">
      {items.map(({ label, icon: Icon }) => {
        const isActive = active === label;
        return (
          <button
            key={label}
            onClick={() => setActive(label)}
            className="flex flex-col items-center justify-center gap-1"
          >
            <div
              className={`p-2 rounded-xl transition-all ${
                isActive ? "bg-primary text-white" : "text-gray-500"
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <span
              className={`text-[11px] font-medium ${
                isActive ? "text-primary" : "text-gray-500"
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
