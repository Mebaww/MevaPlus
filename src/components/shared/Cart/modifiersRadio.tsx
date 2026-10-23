"use client";

import React from "react";
import { ModifierOption } from "@/types/cart";

export interface ModifierOptionRadioProps {
  itemName: string;
  groupName: string;
  option: ModifierOption;
  isSelected: boolean;
  onSelect: (
    itemName: string,
    groupName: string,
    optionId: number | string
  ) => void;
  required?: boolean;
}

export default function ModifierOptionRadio({
  itemName,
  groupName,
  option,
  isSelected,
  onSelect,
}: ModifierOptionRadioProps) {
  const handleRadioChange = () => {
    onSelect(itemName, groupName, option.id);
  };

  const priceNumber = Number(option.price) || 0;

  return (
    <div className="flex items-center text-xs text-muted-foreground cursor-pointer py-1">
      <input
        type="radio"
        id={`${itemName}-${groupName}-${option.id}`}
        name={`${itemName}-${groupName}`}
        checked={isSelected}
        onChange={handleRadioChange}
        className="mr-2"
      />
      <label htmlFor={`${itemName}-${groupName}-${option.id}`} className="flex-1">
        {option.name} {priceNumber > 0 && `(+${priceNumber.toFixed(2)} Br)`}
      </label>
    </div>
  );
}
