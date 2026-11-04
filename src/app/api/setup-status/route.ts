import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { getRestaurantSetupStatus } from "@/lib/setup-status";
import type { SetupStatusResponse } from "@/types/api-contracts";

export async function GET() {
  const context = await requireTenant([
    "owner",
    "manager",
    "waiter",
    "cashier",
    "kitchen",
  ]);
  if (context.error) return context.error;

  try {
    const status = await getRestaurantSetupStatus(context.restaurantId);
    if (!status) return jsonError("Restaurant not found", 404);

    return jsonSuccess<SetupStatusResponse>(status.counts);
  } catch (error) {
    console.error("Failed to load setup status:", error);
    return jsonError("Failed to load setup status", 500);
  }
}
