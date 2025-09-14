"use client";

import { useEffect, useState } from "react";
import TableGridClient from "./TableGridClient";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import { tableCache } from "@/components/indexeddb";
import { useCacheUpdater } from "@/hooks/useCacheUpdater";

export default function TableGrid() {
  const [data, setData] = useState({ tables: [], visits: [] , globalAddOns: []});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useCacheUpdater()
  async function fetchTableData() {
    setLoading(true); 
    setError(null);

    // Always try cache first for instant loading
    try {
      const cached = await tableCache.get();
      if (cached) {
        setData(cached);
        console.log('📦 Using cached tables data');
      }
    } catch (cacheError) {
      console.warn('Cache read failed:', cacheError);
    }

    // If online, fetch fresh data
    if (navigator.onLine) {
      try {
        const res = await axios.get("/api/waiter/tables");
        const freshData = res.data;
        
        setData(freshData);
        await tableCache.set(freshData);
        console.log('✅ Fresh tables data loaded and cached');
        
      } catch (err) {
        console.error('❌ Online fetch failed:', err);
        setError('Failed to fetch fresh data');
        
        // If we don't have cached data, set empty state
        if (!data.tables.length) {
          setData({ tables: [], visits: [], globalAddOns: [] });
        }
      }
    } else {
      console.log('📴 Offline mode - using cached data only');
      setError('Offline - using cached data');
    }

    setLoading(false); 
  }

  useEffect(() => {
    fetchTableData();

    const handleOnline = () => {
      console.log("🌐 Network back online, re-fetching table data...");
      fetchTableData();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-6 w-1/3 bg-muted/50" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="relative p-3 rounded-xl border bg-card shadow-sm space-y-3"
            >
              <Skeleton className="h-20 w-full rounded-lg bg-muted/50" />
              <Skeleton className="h-4 w-1/2 bg-muted/50 mx-auto" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mx-4 mb-4 p-3 bg-amber-100 border border-amber-300 rounded-lg text-amber-800 text-sm">
          ⚡ {error}
        </div>
      )}
      <TableGridClient tables={data.tables} visits={data.visits} globalAddons={data.globalAddOns} />
    </div>
  );
}