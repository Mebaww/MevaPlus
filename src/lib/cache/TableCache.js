"use client";

import { set, get } from "idb-keyval";

const TABLE_CACHE_KEY = "tables-cache";

export async function cacheTables(data) {
  try {
    await set(TABLE_CACHE_KEY, data);
    console.log("Tables cached successfully.");
  } catch (err) {
    console.error("Failed to cache tables", err);
  }
}

export async function getCachedTables() {
  try {
    const data = await get(TABLE_CACHE_KEY);
    return data;
  } catch (err) {
    console.error("Failed to get cached tables", err);
    return null;
  }
}
