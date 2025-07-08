"use client";

import { useState, useMemo } from "react";
import CategoryTabs from "./CategoryTabs";
import FoodsTable from "./FoodsTable";
import AddFoodDialog from "./AddFoodDialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function MenuClient({ categories, foods }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const filteredFoods = useMemo(() => {
    return foods.filter((food) => {
      const matchesCategory =
        activeCategory === "all" || food.category?.name === activeCategory;
      const matchesSearch = food.name.toLowerCase().includes(search.toLowerCase());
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
          className="flex-grow max-w-full sm:max-w-sm bg-white"
        />
        <Button onClick={() => setAddDialogOpen(true)} className="whitespace-nowrap">
          Add Food
        </Button>
      </div>

      {/* Categories Tabs - Full width with horizontal scroll */}
      <div className="overflow-x-auto w-full">
        <CategoryTabs
          categories={categories}
          activeCategory={activeCategory}
          setActiveCategory={setActiveCategory}
          className="w-full min-w-max"
        />
      </div>

      {/* Foods Table */}
      <FoodsTable foods={filteredFoods}  />

      <AddFoodDialog
        open={addDialogOpen}
        
        onOpenChange={setAddDialogOpen}
        categories={categories}
      />
    </div>
  );
}
