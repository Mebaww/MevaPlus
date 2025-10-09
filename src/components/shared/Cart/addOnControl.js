"use client";

import { Minus, Plus } from "lucide-react";
import React from "react"; 

export default function AddonControl({ itemName, addon, onAddonChange }) {
  const quantity = addon.quantity ?? 0;
  return (
    <div className="flex justify-between items-center px-2 py-1.5 mt-1 bg-card border rounded-xl">
      <div>
        <p className="text-sm font-medium">{addon.name}</p>
        <p className="text-xs text-muted-foreground">{addon.price.toFixed(2)} Birr</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            if (quantity > 0)
              onAddonChange(itemName, addon.id, quantity - 1); // Pass itemName and addon.id
          }}
          className="px-2 py-1 rounded-full bg-card hover:cursor-pointer"
        >
          <Minus size={14} />
        </button>
        <span>{quantity}</span>
        <button
          onClick={() =>
            onAddonChange(itemName, addon.id, quantity + 1) // Pass itemName and addon.id
          }
          className="px-2 py-1 rounded-full bg-card hover:cursor-pointer"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}