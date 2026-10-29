"use client";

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
import type { Category } from "@/types/pos";

interface CategoriesTableProps {
  categories: Category[];
}

export default function CategoriesTable({ categories }: CategoriesTableProps) {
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
