"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import type { SetupStatusResponse } from "@/types/api-contracts";

/**
 * Fetches the restaurant's setup counts once so staff-facing screens can tell
 * the difference between "nothing configured yet" and "configured, but quiet".
 */
export function useSetupStatus(enabled = true) {
  const [counts, setCounts] = useState<SetupStatusResponse | null>(null);
  const [loading, setLoading] = useState(enabled);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const data = await api.get<SetupStatusResponse>("/api/setup-status");
      setCounts(data);
    } catch (error) {
      console.error("Failed to load setup status:", error);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void refresh();
  }, [enabled, refresh]);

  return { counts, loading, refresh };
}
