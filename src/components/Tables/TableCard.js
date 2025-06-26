"use client";

import React from 'react';

export default function TableCard({
  id,
  orderId = null,
  status = "available", // 'available', 'reserved', 'on-dine', 'needs-cleaning'
  shape = "rounded-lg", // 'rounded-lg' for square/rectangle, 'rounded-full' for round
  capacity = null, // Optional: number of seats
  onSelect,
  selectedTableId,
}) {
  const isSelected = selectedTableId === id;

  const statusColors = {
    available: "bg-green-500",
    reserved: "bg-red-500",
    "on-dine": "bg-blue-500",
    "needs-cleaning": "bg-yellow-500",
  };

  const statusBorderColors = {
    available: "border-green-400",
    reserved: "border-red-400",
    "on-dine": "border-blue-400",
    "needs-cleaning": "border-yellow-400",
  };

  const clickable = status === "available" ? "cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300" : "opacity-70 cursor-not-allowed";
  const borderHighlight = isSelected ? `border-2 ${statusBorderColors[status] || 'border-primary-400'} ring-4 ring-offset-2 ${statusColors[status].replace('bg', 'ring')} ` : ""; // Border and subtle ring for selection
  const tableShapeClass = shape === "round" ? "rounded-full" : "rounded-lg";

  return (
    <div
      onClick={() => status === "available" && onSelect?.(id)}
      className={`relative flex flex-col items-center justify-start w-36 h-48 sm:w-40 sm:h-52 md:w-44 md:h-56 p-2 bg-gray-50 shadow-lg ${tableShapeClass} ${clickable} ${borderHighlight} transition-all duration-200`}
    >
      {/* Table Top (The main surface) */}
      <div className={`relative w-28 h-28 sm:w-32 sm:h-32 bg-gray-300 rounded-md shadow-inner flex items-center justify-center p-2 ${tableShapeClass} border border-gray-400`}>
        {/* Subtle tabletop details (e.g., wood grain overlay or slight gradient) */}
        <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-400 opacity-80 ${tableShapeClass}"></div>
        <div className="absolute inset-0 bg-[url('/path/to/subtle-wood-texture.png')] bg-cover opacity-10 ${tableShapeClass}"></div> {/* Add your texture here */}

        {/* Table ID and Capacity */}
        <div className="relative z-10 text-center text-sm font-semibold text-gray-800 leading-tight">
          <p className="text-xl font-extrabold">T{id}</p>
          {capacity && <p className="text-xs text-gray-600 mt-1">Seats: {capacity}</p>}
        </div>
      </div>

      {/* Table Legs (simplified, but gives a 3D feel) */}
      <div className="relative w-full h-1/3 flex justify-around items-end pt-2">
        {/* Front Legs */}
        <div className="absolute bottom-0 left-4 w-2 h-1/2 bg-gray-400 shadow-md rounded-b-sm"></div>
        <div className="absolute bottom-0 right-4 w-2 h-1/2 bg-gray-400 shadow-md rounded-b-sm"></div>
        
        {/* Back Legs (slightly recessed or darker to imply depth) */}
        <div className="absolute bottom-0 left-8 w-2 h-1/3 bg-gray-500 shadow-md rounded-b-sm opacity-80 z-0"></div>
        <div className="absolute bottom-0 right-8 w-2 h-1/3 bg-gray-500 shadow-md rounded-b-sm opacity-80 z-0"></div>
      </div>


      {/* Status Indicator at the bottom */}
      <div className="absolute bottom-3 w-full flex flex-col items-center justify-center">
        <div className={`w-4 h-4 ${statusColors[status]} ${tableShapeClass} shadow-md mb-1`} />
        <span className="text-xs font-medium text-gray-700 capitalize">
          {status.replace('-', ' ')}
        </span>
      </div>

      {/* Optional: Order ID Overlay for "on-dine" */}
      {status === "on-dine" && orderId && (
        <div className="absolute top-1 right-1 bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded-full shadow-md z-20">
          #{orderId}
        </div>
      )}
    </div>
  );
}