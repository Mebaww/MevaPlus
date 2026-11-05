"use client";

import { useEffect, useState } from "react";
import Menu from "@/components/waiter/menu/Menu";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayout";
import TopBar from "@/components/shared/topbar";
import { Skeleton } from "@/components/ui/skeleton";
import { deliveryCache } from "@/lib/cache/client-cache";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type { MenuResponse } from "@/types/api-contracts";
import { UtensilsCrossed } from "lucide-react";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { useSession } from "next-auth/react";
import { Category, Dish } from "@/types/pos";

export default function DeliveryPage() {
  const { data: session, status } = useSession();
  const sessionRestaurantId = session?.user?.restaurantId;
  const restaurantId =
    sessionRestaurantId ??
    (typeof window !== "undefined"
      ? Number(localStorage.getItem("mevaplus:active-restaurant-id")) || null
      : null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [allDishes, setAllDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionRestaurantId && typeof window !== "undefined") {
      localStorage.setItem("mevaplus:active-restaurant-id", String(sessionRestaurantId));
    }
  }, [sessionRestaurantId]);

  useEffect(() => {
    if (!restaurantId) return;

    async function fetchData() {
      setLoading(true);
      setError(null);

      let fetchedData: { categories?: Category[]; allDishes?: Dish[] } | null = null;

      // First, try to load cached delivery menu for immediate display
      try {
        const cached = (await deliveryCache.get(restaurantId)) as {
          categories?: Category[];
          allDishes?: Dish[];
        } | null;
        if (cached) {
          setCategories(cached.categories || []);
          setAllDishes(cached.allDishes || []);
          fetchedData = cached;
        }
      } catch (cacheError) {
        console.warn("Cache read failed:", cacheError);
      }

      // Then, try to fetch fresh data if online
      if (navigator.onLine) {
        try {
          const data = await api.get<MenuResponse>("/api/waiter/delivery");

          // Create a map for quick category lookup
          const categoryMap = new Map<number, Category>();
          data.categories.forEach((cat) => {
            categoryMap.set(cat.id, cat);
          });

          // Combine dishes with their full category objects
          const dishesWithCategories: Dish[] = data.allDishes.map((dish) => ({
            ...dish,
            category: dish.categoryId ? categoryMap.get(dish.categoryId) || null : null,
          }));

          setCategories(data.categories);
          setAllDishes(dishesWithCategories);

          await deliveryCache.set(
            {
              categories: data.categories,
              allDishes: dishesWithCategories,
            },
            restaurantId
          );
        } catch (onlineError) {
          console.error("Online fetch failed:", onlineError);
          setError(getApiErrorMessage(onlineError, "Failed to fetch fresh data"));

          // If no cached data was available, set empty state
          if (!fetchedData) {
            setCategories([]);
            setAllDishes([]);
          }
        }
      } else {
        setError("Offline - using cached data");
      }

      setLoading(false);
    }

    fetchData();
  }, [status, restaurantId]);

  if (loading) {
    return (
      <ResponsiveLayout>
        <TopBar />
        <div className="p-4 space-y-4">
          <div className="flex space-x-2 overflow-x-auto pb-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-24 rounded-full bg-muted/50" />
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 mt-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-24 w-full rounded-xl bg-muted/50" />
                <Skeleton className="h-3 w-3/4 bg-muted/50" />
                <Skeleton className="h-3 w-1/2 bg-muted/50" />
              </div>
            ))}
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  // If loading is complete but no data is available
  if (categories.length === 0 && !loading) {
    return (
      <ResponsiveLayout>
        <TopBar />
        <div className="px-4 py-6">
          <SetupEmptyState
            icon={UtensilsCrossed}
            title="No dishes available for delivery"
            description="Nothing is available for delivery right now. Ask your admin or manager to add dishes from the dashboard."
            hint="Once dishes are added, refresh this page and they will appear here for delivery orders."
          />
          {error && (
            <div className="mt-4 p-2 text-xs bg-amber-100 border border-amber-300 rounded-lg text-amber-800">
              {error}
            </div>
          )}
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout>
      <TopBar />
      {error && (
        <div className="mx-4 mb-4 p-3 bg-amber-100 border border-amber-300 rounded-lg text-amber-800 text-sm">
          {error}
        </div>
      )}
      <div className="py-5">
        <Menu categories={categories} allDishes={allDishes} />
      </div>
    </ResponsiveLayout>
  );
}
