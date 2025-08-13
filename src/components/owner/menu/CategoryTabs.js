"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function CategoryTabs({ categories, activeCategory, setActiveCategory, className }) {
  return (
    <Tabs value={activeCategory} onValueChange={setActiveCategory} className={className}>
      <TabsList className="flex space-x-2 px-2 bg-card rounded-md shadow-sm min-w-max">
        <TabsTrigger
          value="all"
          className="px-4 py-2 text-sm rounded-md data-[state=active]:bg-sidebar-accent data-[state=active]:text-white whitespace-nowrap"
        >
          All
        </TabsTrigger>
        {categories.map((cat) => (
          <TabsTrigger
            key={cat.id}
            value={cat.name}
            className="px-4 py-2 text-sm rounded-md data-[state=active]:bg-sidebar-accent data-[state=active]:text-white whitespace-nowrap"
          >
            {cat.name}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
