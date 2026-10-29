"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Category } from "@/types/pos";

interface CategoryTabsProps {
  categories: Category[];
  activeCategory: string;
  setActiveCategory: (value: string) => void;
  className?: string;
}

export default function CategoryTabs({
  categories,
  activeCategory,
  setActiveCategory,
  className,
}: CategoryTabsProps) {
  return (
    <Tabs
      value={activeCategory}
      onValueChange={setActiveCategory}
      className={className}
    >
      <TabsList className="flex space-x-2 px-2 bg-card border  rounded-full shadow-sm min-w-max">
        <TabsTrigger
          value="all"
          className="px-4 text-sm rounded-full w-1/2 whitespace-nowrap"
        >
          All
        </TabsTrigger>
        {categories.map((cat) => (
          <TabsTrigger
            key={cat.id}
            value={cat.name}
            className="px-4 text-sm rounded-full  whitespace-nowrap"
          >
            {cat.name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
