"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import Image from "next/image";

export const columns = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
      className={'bg-neutral-200'}
        checked={
          table.getIsAllPageRowsSelected()
            ? true
            : table.getIsSomePageRowsSelected()
            ? "indeterminate"
            : false
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
      className={'bg-neutral-200 shadow-none'}
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
    size: 40,
  },
  {
  accessorKey: "image",
  header: "Image",
  cell: ({ row }) => (
    <div className="relative w-12 h-12 rounded-md overflow-hidden">
      <Image
        src={row.getValue("image")}
        alt={row.original.name}
        fill
        className="object-cover"
      />
    </div>
  ),
  size: 64,
},

  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorFn: (row) => row.category?.name ?? "Uncategorized",
    id: "category",
    header: "Category",
  },
  {
    accessorKey: "price",
    header: "Price",
    cell: ({ row }) => `$${row.getValue("price").toFixed(2)}`,
  },
  {
    accessorKey: "available",
    header: "Availability",
    cell: ({ row }) =>
      row.getValue("available") ? (
        <span className="font-semibold text-green-600">Available</span>
      ) : (
        <span className="font-semibold text-red-600">Unavailable</span>
      ),
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      <div className="flex gap-2">
        <Button size="sm" variant="outline">
          Edit
        </Button>
        <Button size="sm" variant="destructive">
          Delete
        </Button>
      </div>
    ),
  },
];