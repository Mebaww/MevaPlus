"use client";

import React, { useEffect, useState, useCallback } from "react";
import TableGridClient from "./TableGridClient";
import { Skeleton } from "@/components/ui/skeleton";
import { tableCache } from "@/lib/cache/client-cache";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type { TablesResponse } from "@/types/api-contracts";

type TableDataResponse = TablesResponse;

export default function TableGrid() {
  const { data: session } = useSession();
  const sessionRestaurantId = session?.user?.restaurantId;
  const restaurantId =
    sessionRestaurantId ??
    (typeof window !== "undefined"
      ? Number(localStorage.getItem("mevaplus:active-restaurant-id")) || null
      : null);
  const { connectionEpoch } = useSocket(restaurantId);

  useEffect(() => {
    if (sessionRestaurantId && typeof window !== "undefined") {
      localStorage.setItem("mevaplus:active-restaurant-id", String(sessionRestaurantId));
    }
  }, [sessionRestaurantId]);

  const [data, setData] = useState<TableDataResponse>({
    tables: [],
    visits: [],
    settings: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTableData = useCallback(async (options?: { silent?: boolean }) => {
    if (!restaurantId) return;
    if (!options?.silent) setLoading(true);
    setError(null);

    // Try cache first for instant loading. A silent reconnect refetch keeps the
    // live table state and only replaces it with the fresh server snapshot.
    if (!options?.silent) {
      try {
        const cached = (await tableCache.get(restaurantId)) as TableDataResponse | null;
        if (cached) {
          setData(cached);
        }
      } catch (cacheError) {
        console.warn("Cache read failed:", cacheError);
      }
    }

    // If online, fetch fresh data
    if (typeof navigator !== "undefined" && navigator.onLine) {
      try {
        const freshData = await api.get<TablesResponse>("/api/waiter/tables");

        setData(freshData);
        await tableCache.set(freshData, restaurantId);
      } catch (err) {
        console.error("Online fetch failed:", err);
        setError(getApiErrorMessage(err, "Failed to fetch fresh data"));

        setData((prev) => {
          if (!prev.tables.length) {
            return { tables: [], visits: [], settings: null };
          }
          return prev;
        });
      }
    } else {
      setError("Offline - using cached data");
    }

    if (!options?.silent) setLoading(false);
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

  // Recover events missed during a disconnect with one quiet refetch.
  useEffect(() => {
    if (connectionEpoch > 0) {
      void fetchTableData({ silent: true });
    }
  }, [connectionEpoch, fetchTableData]);

  // Live table/visit updates are handled by TableGridClient, which owns the
  // local merge for every realtime event. Refetching a full snapshot here as
  // well would race that merge and could reset newer state with an older
  // response, so this component only resynchronises after a reconnect.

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
      <TableGridClient
        tables={data.tables}
        visits={data.visits}
        settings={data.settings ?? undefined}
      />
    </div>
  );
}