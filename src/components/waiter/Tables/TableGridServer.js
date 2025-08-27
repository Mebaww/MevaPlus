"use client";

import { useEffect, useState } from "react";
import TableGridClient from "./TableGridClient";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import { cacheTables, getCachedTables } from "@/lib/cache/TableCache";

export default function TableGrid() {
  const [data, setData] = useState({ tables: [], visits: [] });
  const [loading, setLoading] = useState(true);

  async function fetchTableData() {
    setLoading(true); 

    if (!navigator.onLine) {
      //  Strictly offline. Load from cache only.
      const cached = await getCachedTables();
      setData(cached ?? { tables: [], visits: [] });
      setLoading(false);
      return;
    }

    //  Online. Attempt to fetch fresh data.
    try {
      const res = await axios.get("/api/waiter/tables");
      setData(res.data);
      await cacheTables(res.data);
    } catch (err) {
      // 🔴 Case 3: Online but fetch failed.
      // Do NOT fall back to cache here to prevent stale data.
      // The app will remain on a loading screen or show an error state.
      console.warn("Failed to fetch tables online. Displaying empty or old state.", err);
      // You could set a specific error state here if desired
      setData({ tables: [], visits: [] });
    } finally {
      setLoading(false); 
    }
  }

  useEffect(() => {
    //  Initial data fetch on component mount
    fetchTableData();

    function handleOnline() {
      console.log("Network back online, re-fetching table data...");
      fetchTableData(); // re-fetch on reconnect
    }
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("online", handleOnline);
    };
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

  return <TableGridClient tables={data.tables} visits={data.visits} />;
}