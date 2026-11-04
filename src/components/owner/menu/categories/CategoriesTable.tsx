"use client";

import { Tags } from "lucide-react";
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
import { EditCategoryDialog } from "./crud/EditCategory";
import { DeleteCategoryDialog } from "./crud/DeleteCategory";
import type { Category } from "@/types/pos";

interface CategoriesTableProps {
  categories: Category[];
  onCreateCategory?: () => void;
}

export default function CategoriesTable({
  categories,
  onCreateCategory,
}: CategoriesTableProps) {
  if (categories.length === 0) {
    return (
      <div className="space-y-4 px-4 sm:px-6 md:px-8 mt-6">
        <SetupEmptyState
          icon={Tags}
          title="No categories yet"
          description="Categories organise your menu into groups like Breakfast, Drinks, or Main Course. Dishes need a category so your staff can find them quickly on the POS."
          hint="Add a category first — you can then add dishes to it."
          action={
            onCreateCategory ? (
              <Button onClick={onCreateCategory}>+ Create Category</Button>
            ) : null
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 sm:px-6 md:px-8 mt-6">
      <div className="overflow-x-auto rounded-md border bg-card shadow-md">
        <Table className="min-w-[500px]">
          <TableHeader className="bg-sidebar-accent">
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="w-40">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((cat) => (
              <TableRow key={cat.id} className="hover:bg-sidebar-border">
                <TableCell>{cat.name}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <EditCategoryDialog category={cat} />
                    <DeleteCategoryDialog categoryId={cat.id} />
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
