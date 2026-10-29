"use client";

import { signOut } from "next-auth/react";
import type { useRouter } from "next/navigation";
import { clearClientData } from "@/lib/client-data";
import { useOfflineCartStore } from "@/lib/store/offlineCart";

type AppRouter = ReturnType<typeof useRouter>;

export async function logout(router?: AppRouter) {
  const pending = useOfflineCartStore.getState().getSyncStats().pending;
  if (pending > 0 && typeof window !== "undefined") {
    const confirmLogout = window.confirm(
      `You have ${pending} unsynced offline order(s). Logging out will keep them on this device, but they will not sync until someone signs in again. Proceed with sign out?`
    );
    if (!confirmLogout) return;
  }

  try {
    await clearClientData();
  } finally {
    await signOut({ redirect: false });
    if (router) {
      router.push("/login");
      router.refresh();
    } else if (typeof window !== "undefined") {
      window.location.assign("/login");
    }
  }
}
