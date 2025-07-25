"use client";

import { useEffect, useState } from "react";
import Menu from "@/components/waiter/menu/Menu";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";

export default function DeliveryPage() {
  const [categories, setCategories] = useState([]);
  const [allDishes, setAllDishes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get("/api/waiter/delivery");
        const data = response.data;
        setCategories(data.categories);
        setAllDishes(data.allDishes);
      } catch (error) {
        console.error("Failed to fetch delivery data", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <ResponsiveLayout>
        <div className="p-4 space-y-4">
          {/* Category Tabs */}
          <div className="flex space-x-2 overflow-x-auto pb-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-24 rounded-full bg-muted/50" />
            ))}
          </div>

          {/* Dish Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="p-3 rounded-xl border bg-white shadow-sm space-y-3">
                <Skeleton className="h-32 w-full rounded-lg bg-muted/50" />
                <Skeleton className="h-5 w-3/4 bg-muted/50" />
                <Skeleton className="h-4 w-1/2 bg-muted/50" />
              </div>
            ))}
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout>
      <Menu categories={categories} allDishes={allDishes} />
    </ResponsiveLayout>
  );
}
