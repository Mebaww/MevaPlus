"use client";

import React from "react";
import { Minus, Plus } from "lucide-react";
import { AddOnItem } from "@/types/cart";

export interface AddonControlProps {
  itemName: string;
  addon: AddOnItem;
  onAddonChange: (
    itemName: string,
    addonId: number | string,
    quantity: number
  ) => void;
}

export default function AddonControl({
  itemName,
  addon,
  onAddonChange,
}: AddonControlProps) {
  const quantity = addon.quantity ?? 0;
  const priceNumber = Number(addon.price) || 0;

  return (
    <div className="flex justify-between items-center px-2 py-1.5 mt-1 bg-card border rounded-xl">
      <div>
        <p className="text-sm font-medium">{addon.name}</p>
        <p className="text-xs text-muted-foreground">{priceNumber.toFixed(2)} Birr</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (quantity > 0) onAddonChange(itemName, addon.id, quantity - 1);
          }}
          className="px-2 py-1 rounded-full bg-card hover:cursor-pointer"
        >
          <Minus size={14} />
        </button>
        <span>{quantity}</span>
        <button
          type="button"
          onClick={() => onAddonChange(itemName, addon.id, quantity + 1)}
          className="px-2 py-1 rounded-full bg-card hover:cursor-pointer"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}
