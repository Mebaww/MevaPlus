"use client";

import {
  Utensils,
  CupSoda,
  Drumstick,
  Pizza,
  LayoutGrid,
  Search,
  Settings2,
} from "lucide-react";
import React, { useState } from "react";

const categories = [
  { label: "All", icon: LayoutGrid },
  { label: "Beverages", icon: CupSoda },
  { label: "Meals", icon: Drumstick },
  { label: "Cultural", icon: Utensils },
  { label: "Burgers", icon: Pizza },
];

const Categories = () => {
  const [active, setActive] = useState("All");

  return (
    <section className="px-6  mt-2">
      <div className="flex justify-between">
        <h1 className="text-xl font-semibold text-primary mb-3">Menu</h1>
        <div className="flex gap-2 ">
          
            <Search size={30} className="cursor-pointer p-1.5 border rounded-full border-neutral-400" />
            <Settings2 size={30} className="cursor-pointer border p-1.5 rounded-full border-neutral-300" />
         
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
        {categories.map(({ label, icon: Icon }) => {
          const isActive = active === label;
          return (
            <button
              key={label}
              onClick={() => setActive(label)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap transition text-sm font-medium shadow-sm
                ${
                  isActive
                    ? "bg-primary text-white"
                    : "bg-white text-gray-700 hover:bg-primary/10 hover:text-primary"
                }
              `}
            >
              <Icon
                className={`w-4 h-4 ${
                  isActive ? "text-white" : "text-primary"
                }`}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default Categories;
