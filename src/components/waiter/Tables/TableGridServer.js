"use client";

import { useEffect, useState } from "react";
import TableGridClient from "./TableGridClient";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";

export default function TableGrid() {
  const [data, setData] = useState({ tables: [], visits: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchTableData() {
      try {
        const res = await axios.get("/api/waiter/tables");
        setData(res.data);
      } catch (err) {
        console.error("Failed to fetch table data", err);
      } finally {
        setLoading(false);
      }
    }

    fetchTableData();
  }, []);

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        {/* Heading or context skeleton */}
        <Skeleton className="h-6 w-1/3 bg-muted/50" />

        {/* Grid of table cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="relative p-3 rounded-xl border bg-white shadow-sm space-y-3">
            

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
