import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { headers } from "next/headers";
import BaseDashboard from "@/components/admin/shared/dashboard/baseDashboard";
import { unwrapApiData } from "@/lib/api-client";

export default async function ManagerOverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const role = session?.user?.role;
  const restaurantId = session?.user?.restaurantId;

  const resolvedSearchParams = await searchParams;
  const timeRange = resolvedSearchParams?.timeRange || "7d";

  if (!restaurantId) return <div className="p-4 text-muted-foreground">Please log in again.</div>;
  if (role !== "manager" && role !== "owner") return <div className="p-4 text-destructive">Unauthorized access.</div>;

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") || "localhost:3000";
  const proto = requestHeaders.get("x-forwarded-proto") || "http";
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || `${proto}://${host}`;
  const fetchHeaders = new Headers(requestHeaders);

  try {
    const [revenueResponse, topDishesResponse, orderByTypeResponse] =
      await Promise.all([
        fetch(`${baseUrl}/api/admin/analytics/revenue?timeRange=${timeRange}`, { 
          headers: fetchHeaders,
          cache: "no-store",
        }),
        fetch(`${baseUrl}/api/admin/analytics/top-dishes?timeRange=${timeRange}`, { 
          headers: fetchHeaders,
          cache: "no-store",
        }),
        fetch(`${baseUrl}/api/admin/analytics/orders-by-type?timeRange=${timeRange}`, { 
          headers: fetchHeaders,
          cache: "no-store",
        }),
      ]);

    if (!revenueResponse.ok || !topDishesResponse.ok || !orderByTypeResponse.ok) {
      throw new Error("Failed to fetch manager dashboard data");
    }

    const revenueData = unwrapApiData(await revenueResponse.json());
    const topDishesData = unwrapApiData(await topDishesResponse.json());
    const orderByTypeData = unwrapApiData(await orderByTypeResponse.json());

    const propsForDashboard = {
      title: "Manager Dashboard",
      role: role,
      timeRange,
      totalRevenue: revenueData?.totalRevenue ?? 0,
      growth: revenueData?.growth ?? 0,
      peakOrderingHour: revenueData?.peakOrderingHour ?? "N/A",
      topDish: topDishesData?.[0] ?? null,
      chartData: revenueData?.data ?? [],
      orderByType: orderByTypeData ?? [],
      topDishes: topDishesData ?? [],
    };

    return <BaseDashboard {...propsForDashboard} />;
  } catch (error) {
    console.error("Manager dashboard error:", error);
    return <div className="p-4 text-destructive">Error loading manager dashboard data. Please try again.</div>;
  }
}