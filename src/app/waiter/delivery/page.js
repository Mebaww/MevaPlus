"use client";

import { useEffect, useState } from "react";
import Menu from "@/components/waiter/menu/Menu";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import { deliveryCache } from "@/components/indexeddb";
import { useCacheUpdater } from "@/hooks/useCacheUpdater";

export default function DeliveryPage() {
  const [categories, setCategories] = useState([]);
  const [allDishes, setAllDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useCacheUpdater(); 

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);

      // First try to load cached delivery menu
      try {
        const cached = await deliveryCache.get();
        if (cached) {
          setCategories(cached.categories || []);
          setAllDishes(cached.allDishes || []);
          console.log('📦 Using cached delivery data');
        }
      } catch (cacheError) {
        console.warn('Cache read failed:', cacheError);
      }

      // Then try to fetch fresh data if online
      if (navigator.onLine) {
        try {
          const response = await axios.get("/api/waiter/delivery");
          const data = response.data;
          setCategories(data.categories);
          setAllDishes(data.allDishes);
          await deliveryCache.set(data);
          console.log('✅ Fresh delivery data loaded and cached');
        } catch (error) {
          console.error('❌ Online fetch failed:', error);
          setError('Failed to fetch fresh data');
          
          // If no cached data was available, set empty state
          if (categories.length === 0) {
            setCategories([]);
            setAllDishes([]);
          }
        }
      } else {
        console.log('📴 Offline mode - using cached data only');
        setError('Offline - using cached data');
      }

      setLoading(false);
    }

    fetchData();
  }, []);

  if (loading) {
    return (
      <ResponsiveLayout>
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

  return (
    <ResponsiveLayout>
      {error && (
        <div className="mx-4 mb-4 p-3 bg-amber-100 border border-amber-300 rounded-lg text-amber-800 text-sm">
          ⚡ {error}
        </div>
      )}
      <Menu categories={categories} allDishes={allDishes} />
    </ResponsiveLayout>
  );
}