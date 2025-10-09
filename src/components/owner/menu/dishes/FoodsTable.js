"use client";

import Image from "next/image";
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
import { EditDishDialog } from "./crud/EditDishDialog";
import { DeleteDishDialog } from "./crud/DeleteDishDialog";
import { useRouter } from "next/navigation";

export default function FoodsTable({ foods, categories }) {
  const [selected, setSelected] = useState([]);
  const router = useRouter()
  const isSelected = (id) => selected.includes(id);
  
  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selected.length === foods.length) {
      setSelected([]); // Deselect all
    } else {
      setSelected(foods.map((food) => food.id)); // Select all
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {selected.length > 0 && (
        <div className="flex items-center justify-between bg-card border-primary p-3 rounded-lg border-2">
          <p className="text-sm font-medium text-card-foreground">
            {selected.length} item{selected.length > 1 ? "s" : ""} selected
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="bg-blue-600 border-0 text-card-foreground"
            >
              Mark Unavailable
            </Button>
            <Button variant="outline" size="sm" className="bg-accent border-0 text-card-foreground">
              Set Discount
            </Button>
            <Button variant="destructive" size="sm">
              Delete
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-md border overflow-auto bg-card shadow-md">
        <Table>
          <TableHeader className="bg-accent">
            <TableRow>
              <TableHead>
                <input
                  type="checkbox"
                  onChange={toggleSelectAll}
                  checked={selected.length === foods.length}
                  ref={(el) => {
                    if (el)
                      el.indeterminate =
                        selected.length > 0 && selected.length < foods.length;
                  }}
                />
              </TableHead>
              <TableHead>Image</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Availability</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {foods.map((food) => (
              <TableRow
                key={food.id}
                className={`hover:bg-sidebar-accent hover:cursor-pointer ${isSelected(food.id) ? "bg-gray-200" : ""}`}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={isSelected(food.id)}
                    onChange={() => toggleSelect(food.id)}
                    onClick={(e) => e.stopPropagation()} // Prevent row click from toggling
                  />
                </TableCell>
                <TableCell>
                  <div className="relative w-12 h-12 rounded-md overflow-hidden">
                    <Image
                      src={food.image}
                      alt={food.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                </TableCell>
                <TableCell>{food.name}</TableCell>
                <TableCell>{food.category?.name || "Uncategorized"}</TableCell>
                <TableCell>ETB {Number(food.price).toFixed(2)}</TableCell>
                <TableCell>
                  {food.available ? (
                    <span className="font-semibold text-green-600">
                      Available
                    </span>
                  ) : (
                    <span className="font-semibold text-red-600">
                      Unavailable
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <EditDishDialog
                      dish={food}
                      categories={categories} // ✅ categories must be passed into FoodsTable
                      onUpdate={() => {
                       router.refresh()
                      }}
                    />
                    <DeleteDishDialog
                      dishId={food.id}
                      onDelete={() => {
                    router.refresh()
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
