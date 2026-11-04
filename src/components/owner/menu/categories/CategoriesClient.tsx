"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import CreateCategoryDialog from "./crud/CreateCategoryDialog";
import CategoriesTable from "./CategoriesTable";
import type { Category } from "@/types/pos";

interface CategoriesClientProps {
  getCategories: Category[];
}

const CategoriesClient = ({ getCategories }: CategoriesClientProps) => {
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false);
  return (
    <div>
      <div className="flex justify-between px-6">
        <h2 className="text-2xl">Categories</h2>
        <Button
          variant="outline"
          onClick={() => setCreateCategoryOpen(true)}
          className={" cursor-pointer "}
        >
          + Create Category
        </Button>
      </div>
      <CategoriesTable
        categories={getCategories}
        onCreateCategory={() => setCreateCategoryOpen(true)}
      />
      <CreateCategoryDialog
        open={createCategoryOpen}
        onOpenChange={setCreateCategoryOpen}
      />
    </div>
  );
};

export default CategoriesClient;
