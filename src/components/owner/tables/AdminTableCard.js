"use client";

import { useState } from "react";
import { MoreVertical } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EditTableDialog } from "./EditTableDialog";
import DeleteTableDialog from "./DeleteTableDialog";


export default function TableAdminCard({ table, onUpdate }) {
  const [showOptions, setShowOptions] = useState(false);

  const statusColor = {
    available: "bg-green-100 text-green-700",
    reserved: "bg-red-100 text-red-700",
    on_dine: "bg-blue-100 text-blue-700",
  }[table.status] || "bg-gray-100 text-gray-600";

  return (
    <>
      <div className="relative p-2 rounded-xl shadow-sm max-w-[200px] hover:shadow-md transition cursor-pointer bg-white border border-gray-200">
        {/* Manage icon */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowOptions(true);
          }}
          className="absolute top-2 right-2 text-gray-500 hover:text-gray-700"
        >
          <MoreVertical size={18} />
        </button>

        {/* Order Tag (Optional) */}
        {table.orderId && (
          <span className="absolute top-2 left-2 text-xs font-medium text-white bg-primary px-2 py-0.5 rounded-full shadow-sm">
            #{table.orderId}
          </span>
        )}

        {/* Table Shape */}
        <div
          className={`w-20 h-20 mx-auto flex items-center justify-center text-center shadow-inner ${
            table.shape === "round" ? "rounded-full" : "rounded-lg"
          } bg-gradient-to-br from-gray-100 to-gray-200`}
        >
          <div>
            <p className="font-bold text-lg text-gray-700">{table.name}</p>
            {table.seats && <p className="text-xs text-gray-500">Seats {table.seats}</p>}
          </div>
        </div>

        {/* Status Label */}
        <div className="mt-2 text-center">
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${statusColor}`}>
            {table.status === "on_dine" ? "In Use" : table.status.charAt(0).toUpperCase() + table.status.slice(1)}
          </span>
        </div>
      </div>

      {/* Dialog with Edit/Delete Options */}
      <Dialog open={showOptions} onOpenChange={setShowOptions}>
        <DialogContent className="bg-neutral-100 max-w-sm space-y-4">
          <DialogHeader>
            <DialogTitle>Manage Table: {table.name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <EditTableDialog
              table={table}
              onUpdate={() => {
                setShowOptions(false);
                onUpdate?.();
              }}
            />
            <DeleteTableDialog
              tableId={table.id}
              onDelete={() => {
                setShowOptions(false);
                onUpdate?.();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
