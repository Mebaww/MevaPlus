"use client";

import { useEffect, useState } from "react";
import TableGridClient from "./TableGridClient";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import { cacheTables, getCachedTables } from "@/lib/cache/TableCache";

export default function TableGrid() {
  const [data, setData] = useState({ tables: [], visits: [] });
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  async function fetchTableData() {
    if (!navigator.onLine) {
      // Offline: load from cache
      const cached = await getCachedTables();
      if (cached) {
        setData({
          tables: cached.tables || [],
          visits: cached.visits || [],
        });
      } else {
        setData({ tables: [], visits: [] });
      }
      setLoading(false);
      return;
    }

    try {
      const res = await axios.get("/api/waiter/tables");
      setData(res.data);
      await cacheTables(res.data);
    } catch (err) {
      console.warn("Failed to fetch tables, using cache...", err);
      const cached = await getCachedTables();
      if (cached) {
        setData({
          tables: cached.tables || [],
          visits: cached.visits || [],
        });
      } else {
        setData({ tables: [], visits: [] });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTableData();

    function handleOnline() {
      setIsOffline(false);
      fetchTableData(); // Re-fetch when back online
    }

    function handleOffline() {
      setIsOffline(true);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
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
