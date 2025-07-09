"use client";
import { Button } from "@/components/ui/button";
import React, { useState } from "react";
import CreateCategoryDialog from "./crud/CreateCategoryDialog";
import CategoriesTable from "./CategoriesTable";

const CategoriesClient = ({ getCategories }) => {
  const [createCategoryOpen, setCreateCategoryOpen] = useState(false);
  return (
    <div>
      <div className="flex justify-between px-6">
        <h2 className="text-2xl">Categories</h2>
        <Button
          variant="outline"
          onClick={() => setCreateCategoryOpen(true)}
          className={"bg-accent cursor-pointer hover:bg-accent/90"}
        >
          + Create Category
        </Button>
      </div>
      <CategoriesTable categories={getCategories} />
      <CreateCategoryDialog
        open={createCategoryOpen}
        onOpenChange={setCreateCategoryOpen}
      />
    </div>
  );
};

export default CategoriesClient;
