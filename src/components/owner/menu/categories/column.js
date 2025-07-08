// column.js
import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

export const columns = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllRowsSelected()}
        onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
        aria-label="Select all rows"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label={`Select row ${row.id}`}
      />
    ),
    size: 40,
  },
  {
    accessorKey: "name",
    header: "Category Name",
    cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => {
      const category = row.original;

      const handleEdit = () => {
        alert(`Edit category: ${category.name}`);
      };

      const handleDelete = () => {
        if (confirm(`Delete category: ${category.name}?`)) {
          alert(`Deleted category: ${category.name}`);
        }
      };

      return (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={handleEdit}>
            Edit
          </Button>
          <Button size="sm" variant="destructive" onClick={handleDelete}>
            Delete
          </Button>
        </div>
      );
    },
  },
];
