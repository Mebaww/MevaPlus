import { set, get } from "idb-keyval";

const DELIVERY_CACHE_KEY = "delivery-menu";

export async function cacheDeliveryMenu(data) {
  try {
    await set(DELIVERY_CACHE_KEY, data);
  } catch (err) {
    console.error("Failed to cache delivery menu", err);
  }
}

export async function getCachedDeliveryMenu() {
  try {
    return await get(DELIVERY_CACHE_KEY);
  } catch (err) {
    console.error("Failed to get cached delivery menu", err);
    return null;
  }
}
