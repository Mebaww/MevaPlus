"use client";

import { DishImage } from "@/components/shared/DishImage";
import Link from "next/link";
import { SearchX, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { EditDishDialog } from "./crud/EditDishDialog";
import { DeleteDishDialog } from "./crud/DeleteDishDialog";
import type { Category, Dish } from "@/types/pos";

interface FoodsTableProps {
  foods: Dish[];
  categories: Category[];
  hasAnyDishes: boolean;
  onAddFood: () => void;
}

export default function FoodsTable({
  foods,
  categories,
  hasAnyDishes,
  onAddFood,
}: FoodsTableProps) {
  if (!hasAnyDishes) {
    return (
      <div className="pb-6">
        <SetupEmptyState
          icon={UtensilsCrossed}
          title="No dishes yet"
          description="Dishes are the items guests can actually order. Add your first dish so it appears on the POS, reaches the kitchen, and starts bringing in revenue."
          hint={
            categories.length === 0
              ? "Create a category first, then come back to add your first dish."
              : "Choose a category, set a price, and add a photo so staff can find it quickly."
          }
          action={
            categories.length === 0 ? (
              <Button asChild variant="outline">
                <Link href="/owner/setup/categories">
                  Create a category first
                </Link>
              </Button>
            ) : (
              <Button onClick={onAddFood}>Add Dish</Button>
            )
          }
        />
      </div>
    );
  }

  if (foods.length === 0) {
    return (
      <div className="pb-6">
        <SetupEmptyState
          icon={SearchX}
          title="No dishes match"
          description="Try clearing the search or choosing a different category."
        />
      </div>
    );
  }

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
                  <div className="relative w-12 h-12 rounded-md overflow-hidden border">
                    <DishImage
                      src={food.image}
                      alt={food.name}
                      fill
                      className="object-cover"
                      fallbackIconClassName="size-4"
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
