"use client";

import React, { useEffect, useState, useCallback } from "react";
import TableGridClient from "./TableGridClient";
import axios from "axios";
import { Skeleton } from "@/components/ui/skeleton";
import { tableCache } from "@/lib/cache/client-cache";
import { useCacheUpdater } from "@/hooks/useCacheUpdater";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { RestaurantSettingsSummary, Table, VisitSummary } from "@/types/pos";

interface TableDataResponse {
  tables: Table[];
  visits: VisitSummary[];
  settings?: RestaurantSettingsSummary;
}

export default function TableGrid() {
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  const [data, setData] = useState<TableDataResponse>({ tables: [], visits: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useCacheUpdater();

  const fetchTableData = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    setError(null);

    // Try cache first for instant loading
    try {
      const cached = (await tableCache.get(restaurantId)) as TableDataResponse | null;
      if (cached) {
        setData(cached);
      }
    } catch (cacheError) {
      console.warn("Cache read failed:", cacheError);
    }

    // If online, fetch fresh data
    if (typeof navigator !== "undefined" && navigator.onLine) {
      try {
        const res = await axios.get("/api/waiter/tables");
        const freshData = unwrapApiData(res.data) as TableDataResponse;

        setData(freshData);
        await tableCache.set(freshData, restaurantId);
      } catch (err) {
        console.error("Online fetch failed:", err);
        setError(getApiErrorMessage(err, "Failed to fetch fresh data"));

        setData((prev) => {
          if (!prev.tables.length) {
            return { tables: [], visits: [] };
          }
          return prev;
        });
      }
    } else {
      setError("Offline - using cached data");
    }

    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    if (!restaurantId) return;
    fetchTableData();

    const handleOnline = () => {
      fetchTableData();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [restaurantId, fetchTableData]);

  // Live socket updates for table occupancy & visit status
  useEffect(() => {
    if (socket && isConnected) {
      const onTableUpdate = () => {
        fetchTableData();
      };

      socket.on?.("order-status-update", onTableUpdate);
      socket.on?.("order-approved", onTableUpdate);
      socket.on?.("order-placed", onTableUpdate);

      return () => {
        socket.off?.("order-status-update", onTableUpdate);
        socket.off?.("order-approved", onTableUpdate);
        socket.off?.("order-placed", onTableUpdate);
      };
    }
  }, [socket, isConnected, fetchTableData]);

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
      <TableGridClient tables={data.tables} visits={data.visits} settings={data.settings} />
    </div>
  );
}
