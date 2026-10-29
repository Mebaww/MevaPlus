"use client";

import { useEffect, useMemo, useState } from "react";
import { SearchIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AdminTableRow, TableSectionGroup } from "@/types/pos";

export interface SectionSavePayload {
  name: string;
  tableIds: number[];
}

interface SectionDialogProps {
  tables: AdminTableRow[];
  section: TableSectionGroup | null;
  onSave: (payload: SectionSavePayload) => void;
  onCancel: () => void;
  isLoading: boolean;
}

export default function SectionDialog({
  tables,
  section = null,
  onSave,
  onCancel,
  isLoading,
}: SectionDialogProps) {
  const [name, setName] = useState("");
  const [selectedTableIds, setSelectedTableIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setName(section?.name ?? "");
    setSelectedTableIds(section?.tables.map((table) => table.id) ?? []);
  }, [section]);

  const filteredTables = useMemo(() => {
    if (!searchQuery.trim()) return tables;
    const lowerQuery = searchQuery.toLowerCase();
    return tables.filter((table) =>
      table.name.toLowerCase().includes(lowerQuery)
    );
  }, [tables, searchQuery]);

  const handleTableChange = (
    tableId: number,
    isChecked: boolean | "indeterminate"
  ) => {
    setSelectedTableIds((prev) => {
      if (isChecked === true) return [...prev, tableId];
      return prev.filter((id) => id !== tableId);
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave({ name, tableIds: selectedTableIds });
  };

  const isAdding = section?.id === "unassigned";

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{isAdding ? "Add New Section" : "Edit Section"}</DialogTitle>
      </DialogHeader>

      <div className="space-y-4">
        <Input
          placeholder="Section Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isLoading}
        />
        <div className="space-y-2">
          <h3 className="font-medium text-sm">Assign Tables</h3>
          <div className="relative">
            <SearchIcon className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tables..."
              className="pl-8"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <ScrollArea className="h-40 border rounded-md">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-2">
              {filteredTables.length === 0 ? (
                <p className="text-sm text-muted-foreground col-span-full text-center">
                  No tables found.
                </p>
              ) : (
                filteredTables.map((table) => (
                  <div key={table.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`table-${table.id}`}
                      checked={selectedTableIds.includes(table.id)}
                      onCheckedChange={(checked) =>
                        handleTableChange(table.id, checked)
                      }
                      disabled={
                        !isAdding &&
                        table.sectionId != null &&
                        table.sectionId !== section?.id
                      }
                    />
                    <Label htmlFor={`table-${table.id}`} className="text-sm">
                      {table.name} ({table.seats})
                    </Label>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      <DialogFooter className="flex-row gap-2 justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading
            ? "Processing..."
            : isAdding
              ? "Create Section"
              : "Update Section"}
        </Button>
      </DialogFooter>
    </form>
  );
}
