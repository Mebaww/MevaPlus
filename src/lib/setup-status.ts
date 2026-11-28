import { unstable_cache } from "next/cache";
import prisma from "@/lib/prisma";

export const SETUP_STATUS_TAG = "restaurant-setup-status";
const SETUP_STATUS_REVALIDATE_SECONDS = 15;

export interface RestaurantSetupStatus {
  restaurantId: number;
  restaurantName: string;
  counts: {
    categories: number;
    dishes: number;
    tables: number;
    team: number;
  };
}

/**
 * Cached setup counts so the owner banner does not hit the database on every
 * navigation. Mutations invalidate SETUP_STATUS_TAG for an immediate refresh.
 */
export const getRestaurantSetupStatus = unstable_cache(
  async (restaurantId: number): Promise<RestaurantSetupStatus | null> => {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            categories: { where: { isDeleted: false } },
            dishes: { where: { isDeleted: false } },
            tables: { where: { isDeleted: false } },
            users: { where: { isDeleted: false } },
            invites: { where: { accepted: false } },
          },
        },
      },
    });

    if (!restaurant) return null;

    return {
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      counts: {
        categories: restaurant._count.categories,
        dishes: restaurant._count.dishes,
        tables: restaurant._count.tables,
        team: restaurant._count.users + restaurant._count.invites,
      },
    };
  },
  ["restaurant-setup-status"],
  {
    revalidate: SETUP_STATUS_REVALIDATE_SECONDS,
    tags: [SETUP_STATUS_TAG],
  }
);
