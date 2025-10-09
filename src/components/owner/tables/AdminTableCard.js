"use client";

import { useState } from "react";
import { MoreVertical, Users, Clock, CheckCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EditTableDialog } from "./EditTableDialog";
import DeleteTableDialog from "./DeleteTableDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function TableAdminCard({ table, onUpdate, viewMode = 'grid' }) {
  const [showOptions, setShowOptions] = useState(false);

  const statusConfig = {
    available: { 
      color: "bg-green-100 text-green-700 border-green-200",
      icon: CheckCircle,
      label: "Available"
    },
    reserved: { 
      color: "bg-orange-100 text-orange-700 border-orange-200",
      icon: Clock,
      label: "Reserved"
    },
    on_dine: { 
      color: "bg-blue-100 text-blue-700 border-blue-200",
      icon: Users,
      label: "In Use"
    },
  }[table.status] || { 
    color: "bg-gray-100 text-gray-600 border-gray-200",
    icon: Users,
    label: "Unknown"
  };

  const StatusIcon = statusConfig.icon;

  if (viewMode === 'list') {
    return (
      <div className="flex items-center justify-between p-3 bg-card border rounded-lg hover:shadow-md transition-shadow group">
        <div className="flex items-center gap-4 flex-1">
          {/* Table Shape Indicator */}
          <div className={`w-12 h-12 flex items-center justify-center ${
            table.shape === "round" ? "rounded-full" : "rounded-lg"
          } bg-gradient-to-br from-gray-100 to-gray-200 border`}>
            <span className="font-bold text-gray-700">{table.name}</span>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold">{table.name}</h3>
            </div>
            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Users size={14} />
                {table.seats || 0} seats
              </span>
              <span className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border ${statusConfig.color}`}>
                <StatusIcon size={12} />
                {statusConfig.label}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 transition-opacity">
          {table.orderId && (
            <span className="text-xs font-medium text-white bg-primary px-2 py-1 rounded-full">
              Order #{table.orderId}
            </span>
          )}
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2 text-foreground hover:text-foreground rounded-md hover:bg-accent">
                <MoreVertical size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowOptions(true)}>
                Manage Table
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Dialog open={showOptions} onOpenChange={setShowOptions}>
          <DialogContent className="bg-card max-w-sm space-y-4">
            <DialogHeader>
              <DialogTitle>Manage Table: {table.name}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-3">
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
      </div>
    );
  }

  // Grid View
  return (
    <div className="relative group">
      <div className="relative p-4 rounded-xl shadow-sm border bg-card hover:shadow-md transition-all duration-200">
        {/* Manage icon */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="absolute top-3 right-3 text-muted-foreground cursor-pointer transition-opacity p-1 rounded-md hover:bg-accent">
              <MoreVertical size={16} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setShowOptions(true)}>
              Manage Table
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Order Tag */}
        {table.orderId && (
          <span className="absolute top-3 left-3 text-xs font-medium text-white bg-primary px-2 py-1 rounded-full shadow-sm">
            #{table.orderId}
          </span>
        )}

        {/* Table Content */}
        <div className="flex flex-col items-center gap-3">
          <div
            className={`w-20 h-20 flex items-center justify-center ${
              table.shape === "round" ? "rounded-full" : "rounded-lg"
            } bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-gray-200 shadow-inner`}
          >
            <div className="text-center">
              <p className="font-bold text-lg text-gray-800">{table.name}</p>
              {table.seats && (
                <p className="text-xs text-gray-600 flex items-center gap-1 mt-1">
                  <Users size={12} />
                  {table.seats}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center gap-1">
            <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border ${statusConfig.color}`}>
              <StatusIcon size={12} />
              {statusConfig.label}
            </span>
          </div>
        </div>
      </div>

      <Dialog open={showOptions} onOpenChange={setShowOptions}>
        <DialogContent className="bg-card max-w-sm space-y-4">
          <DialogHeader>
            <DialogTitle>Manage Table: {table.name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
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
    </div>
  );
}