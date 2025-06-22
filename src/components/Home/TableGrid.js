"use client";
import React from "react";

const tables = [
  { name: "T43", status: "available", shape: "square" },
  { name: "T45", orderId: "#457841", status: "processing", shape: "circle" },
  { name: "T46", status: "available", shape: "square" },
  { name: "T47", orderId: "#457875", status: "occupied", shape: "square" },
  { name: "T51", orderId: "#457894", status: "occupied", shape: "circle" },
  { name: "T52", status: "available", shape: "square" },
];

export default function TableGrid() {
  const availableTables = tables.filter((table) => table.status === "available");

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 p-2">
      {availableTables.map((table, index) => (
        <div
          key={index}
          className="bg-white rounded-xl p-4 border-b-4 border-green-500 shadow hover:scale-[1.02] transition-transform duration-200"
        >
          <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
            {/* Table shape */}
            <div
              className={`w-16 h-16 bg-gray-300 ${
                table.shape === "circle" ? "rounded-full" : "rounded-md"
              }`}
            ></div>

            {/* Seat lines */}
            <div className="absolute top-1 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-gray-400" />
            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-gray-400" />
            <div className="absolute left-1 top-1/2 -translate-y-1/2 h-8 w-0.5 bg-gray-400" />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-0.5 bg-gray-400" />
          </div>

          {/* Table label */}
          <p className="mt-3 text-center text-sm font-semibold">{table.name}</p>
        </div>
      ))}
    </div>
  );
}
