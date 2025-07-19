"use client";

import { useState, useMemo } from "react";
import { MenuCard } from "./MenuCard";
import CategorySelector from "@/components/shared/categories/cat";

export default function Menu({ categories, allDishes }) {
  const [activeCategory, setActiveCategory] = useState("All");

  const filteredDishes = useMemo(() => {
    if (activeCategory === "All") return allDishes;
    return allDishes.filter((dish) => dish.category?.name === activeCategory);
  }, [activeCategory, allDishes]);

  return (
    <div className="px-2">
      <CategorySelector
        categories={categories}
        active={activeCategory}
        onChange={setActiveCategory}
      />

      {/* Dish Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
        {filteredDishes.map((item) => (
          <MenuCard
            key={item.id}
            dishId={item.id}
            name={item.name}
            isFasting={item.isFasting}
            description={item.description}
            image={item.image}
            price={item.price}
            modifierGroups={item.ModifierGroup}  
            directAddOns={item.directAddOns}      // note casing and plural
            category={item.category?.name ?? "Uncategorized"}
          />
        ))}
      </div>
    </div>
  );
}
