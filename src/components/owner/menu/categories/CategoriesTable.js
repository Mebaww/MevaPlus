"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EditCategoryDialog } from "./crud/EditCategory";
import { DeleteCategoryDialog } from "./crud/DeleteCategory";
import toast from "react-hot-toast";

export default function CategoriesTable({ categories }) {
  const [selected, setSelected] = useState([]);

  const isSelected = (id) => selected.includes(id);

  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selected.length === categories.length) {
      setSelected([]);
    } else {
      setSelected(categories.map((cat) => cat.id));
    }
  };

  return (
    <div className="space-y-4 px-8 mt-6">
      {selected.length > 0 && (
        <div className="flex items-center justify-between bg-primary border-primary p-3 rounded-lg border-2">
          <p className="text-sm font-medium text-white">
            {selected.length} categor{selected.length > 1 ? "ies" : "y"}{" "}
            selected
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="bg-blue-600 border-0 text-white"
            >
              Archive
            </Button>
            <Button variant="destructive" size="sm">
              Delete
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-md border w-2xl mx-auto justify-center flex items-center bg-white shadow-md">
        <Table>
          <TableHeader className="bg-neutral-300">
            <TableRow>
              <TableHead>
                <input
                  type="checkbox"
                  onChange={toggleSelectAll}
                  checked={selected.length === categories.length}
                  ref={(el) => {
                    if (el)
                      el.indeterminate =
                        selected.length > 0 &&
                        selected.length < categories.length;
                  }}
                />
              </TableHead>
              <TableHead>Name</TableHead>

              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((cat) => (
              <TableRow
                key={cat.id}
                className={`hover:bg-gray-50 ${isSelected(cat.id) ? "bg-gray-100" : ""}`}
              >
                <TableCell>
                  <input
                    type="checkbox"
                    checked={isSelected(cat.id)}
                    onChange={() => toggleSelect(cat.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </TableCell>
                <TableCell>{cat.name}</TableCell>

                <TableCell>
                  <div className="flex gap-2">
                    <EditCategoryDialog
                      category={cat}
                      onUpdate={() => {
                     
                      }}
                    />
                    <DeleteCategoryDialog
                      categoryId={cat.id}
                      onDelete={() => {
                     
                      }}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
