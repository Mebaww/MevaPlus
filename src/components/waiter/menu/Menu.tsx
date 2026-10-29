"use client";

import React, { useState, useMemo } from "react";
import { MenuCard } from "./MenuCard";
import CategorySelector from "@/components/shared/categories/CategorySelector";
import { Category, Dish } from "@/types/pos";

export interface MenuProps {
  categories: Category[];
  allDishes: Dish[];
}

export default function Menu({ categories, allDishes }: MenuProps) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");

  const filteredDishes = useMemo(() => {
    let dishes = allDishes || [];

    if (activeCategory !== "All") {
      dishes = dishes.filter((dish) =>
        activeCategory === "Uncategorized"
          ? !dish.category
          : dish.category?.name === activeCategory
      );
    }

    if (search.trim()) {
      const searchLower = search.toLowerCase();
      dishes = dishes.filter((dish) =>
        dish.name.toLowerCase().includes(searchLower)
      );
    }

    return dishes;
  }, [activeCategory, search, allDishes]);

  return (
    <div className="px-3 pb-[80px]">
      <CategorySelector
        categories={categories}
        active={activeCategory}
        onChange={setActiveCategory}
        searchValue={search}
        onSearchChange={setSearch}
      />
      <div className="max-w-7xl">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
          {filteredDishes.map((item) => (
            <MenuCard
              key={item.id}
              dishId={item.id}
              name={item.name}
              isFasting={item.isFasting}
              description={item.description}
              image={item.image}
              price={item.price}
              modifierGroups={item.modifierGroups}
              AddOns={item.addOns}
              category={item.category?.name ?? "Uncategorized"}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
