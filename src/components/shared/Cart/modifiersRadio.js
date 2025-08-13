"use client";

import React from 'react';

export default function ModifierOptionRadio({ itemName, groupName, option, isSelected, onSelect }) {
 const handleRadioChange = () => {
    onSelect(itemName, groupName, option.id); // <--- ENSURE THIS IS option.id
};
  return (
    <div className="flex items-center text-xs text-muted-foreground cursor-pointer py-1">
      <input
        type="radio"
        id={`${itemName}-${groupName}-${option.id}`}
        name={`${itemName}-${groupName}`} // Group radio buttons by item and modifier group
        checked={isSelected}
        onChange={handleRadioChange}
        className="mr-2"
      />
      <label htmlFor={`${itemName}-${groupName}-${option.id}`} className="flex-1">
        {option.name} {option.price > 0 && `(+${option.price.toFixed(2)} Br)`}
      </label>
    </div>
  );
}