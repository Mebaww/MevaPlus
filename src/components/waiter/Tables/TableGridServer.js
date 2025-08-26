"use client";

import { useEffect, useState } from "react";
import TableGridClient from "./TableGridClient";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import { cacheTables, getCachedTables } from "@/lib/cache/TableCache";

export default function TableGrid() {
  const [data, setData] = useState({ tables: [], visits: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTableData() {
      // Try cached data first
      const cached = await getCachedTables();
      if (cached) {
        setData({
          tables: cached.tables || [],
          visits: cached.visits || [],
        });
        setLoading(false);
      }

      try {
        const res = await axios.get("/api/waiter/tables");
        setData(res.data);
        await cacheTables(res.data);
        setLoading(false);
      } catch (err) {
        console.warn("Offline: using cached tables", err);
        if (!cached) setLoading(false);
      }
    }

    fetchTableData();
  }, []);

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        <Skeleton className="h-6 w-1/3 bg-muted/50" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="relative p-3 rounded-xl border bg-card shadow-sm space-y-3">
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
