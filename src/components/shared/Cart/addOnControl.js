"use client";

import { Minus, Plus } from "lucide-react";
import React from "react"; // Added React import for clarity, though not strictly necessary in Next.js 13+ component files

export default function AddonControl({ itemName, addon, onAddonChange }) { // Changed dishId to itemName for consistency with cart structure
  const quantity = addon.quantity ?? 0;

  return (
    <div className="flex justify-between items-center px-3 py-1 bg-gray-100 rounded">
      <div>
        <p className="text-sm font-medium">{addon.name}</p>
        <p className="text-xs text-gray-500">{addon.price.toFixed(2)} Birr</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            if (quantity > 0)
              onAddonChange(itemName, addon.id, quantity - 1); // Pass itemName and addon.id
          }}
          className="px-2 py-1 rounded-full bg-gray-200 hover:bg-gray-300"
        >
          <Minus size={14} />
        </button>
        <span>{quantity}</span>
        <button
          onClick={() =>
            onAddonChange(itemName, addon.id, quantity + 1) // Pass itemName and addon.id
          }
          className="px-2 py-1 rounded-full bg-gray-200 hover:bg-gray-300"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}