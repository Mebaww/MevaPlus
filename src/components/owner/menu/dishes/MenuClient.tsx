"use client";

import { Button } from "@/components/ui/button";
import AddFoodDialog from "./crud/AddFoodDialog";
import CategoryTabs from "../CategoryTabs";
import FoodsTable from "./FoodsTable";
import { Input } from "@/components/ui/input";
import { useMemo, useState } from "react";
import type { Category, Dish } from "@/types/pos";

interface MenuClientProps {
  categories: Category[];
  foods: Dish[];
}

export default function MenuClient({ categories, foods }: MenuClientProps) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const filteredFoods = useMemo(() => {
    return foods.filter((food) => {
      const matchesCategory =
        activeCategory === "all" || food.category?.name === activeCategory;
      const matchesSearch = food.name
        .toLowerCase()
        .includes(search.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search, foods]);

  return (
    <div className="space-y-6">
      {/* Top Row: Search + Add Food */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Input
          placeholder="Search foods..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-grow max-w-full sm:max-w-sm bg-card"
        />
        <div className="flex gap-2">
          <Button
            variant={"outline"}
            onClick={() => setAddDialogOpen(true)}
            className="whitespace-nowrap cursor-pointer"
          >
            Add Food
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto w-full">
        <CategoryTabs
          categories={categories}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          className="w-full min-w-max"
        />
      </div>

      <FoodsTable
        foods={filteredFoods}
        categories={categories}
        hasAnyDishes={foods.length > 0}
        onAddFood={() => setAddDialogOpen(true)}
      />

      <AddFoodDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        categories={categories}
      />
    </div>
  );
}
