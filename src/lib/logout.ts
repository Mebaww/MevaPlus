"use client";

import { signOut } from "next-auth/react";
import type { useRouter } from "next/navigation";
import { clearClientData } from "@/lib/client-data";

type AppRouter = ReturnType<typeof useRouter>;

export async function logout(router?: AppRouter) {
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
