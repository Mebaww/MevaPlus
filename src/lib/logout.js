"use client";

import { signOut } from "next-auth/react";
import { clearClientData } from "@/lib/client-data";

export async function logout(router) {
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
