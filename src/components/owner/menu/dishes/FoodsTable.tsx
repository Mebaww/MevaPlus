"use client";

import Image from "next/image";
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
import type { Category, Dish } from "@/types/pos";

interface FoodsTableProps {
  foods: Dish[];
  categories: Category[];
}

export default function FoodsTable({ foods, categories }: FoodsTableProps) {
  return (
    <div className="space-y-4 pb-6">
      <div className="rounded-md border overflow-auto bg-card shadow-md">
        <Table>
          <TableHeader className="bg-accent">
            <TableRow>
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
                className="hover:bg-sidebar-accent hover:cursor-pointer"
              >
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
                    <EditDishDialog dish={food} categories={categories} />
                    <DeleteDishDialog dishId={food.id} />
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
