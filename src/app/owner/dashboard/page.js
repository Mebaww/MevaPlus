// app/admin/overview/page.js
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { headers } from "next/headers";
import BaseDashboard from "@/components/admin/shared/dashboard/baseDashboard";

// Utility function to get the API URL
function getApiUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

export default async function OverviewDashboard({ searchParams }) {
  const session = await getServerSession(authOptions);
  const role = session?.user?.role;
  const restaurantId = session?.user?.restaurantId;
  const timeRange = searchParams?.timeRange || "7d";
  const baseUrl = getApiUrl();

  if (!restaurantId) return <div>Please log in again.</div>;

  const requestHeaders = headers();
  const fetchHeaders = new Headers(requestHeaders);

  try {
    const [revenueResponse, topDishesResponse, orderByTypeResponse] =
      await Promise.all([
        fetch(`${baseUrl}/api/admin/analytics/revenue?timeRange=${timeRange}`, { 
          headers: fetchHeaders 
        }),
        fetch(`${baseUrl}/api/admin/analytics/top-dishes?timeRange=${timeRange}`, { 
          headers: fetchHeaders 
        }),
        fetch(`${baseUrl}/api/admin/analytics/orders-by-type?timeRange=${timeRange}`, { 
          headers: fetchHeaders 
        }),
      ]);

    if (!revenueResponse.ok || !topDishesResponse.ok || !orderByTypeResponse.ok) {
      throw new Error("Failed to fetch data");
    }

    const revenueData = await revenueResponse.json();
    const topDishesData = await topDishesResponse.json();
    const orderByTypeData = await orderByTypeResponse.json();

    // Proper data normalization
    const propsForDashboard = {
      title: "Overview Dashboard",
      role,
      timeRange,
      totalRevenue: revenueData?.totalRevenue ?? 0,
      growth: revenueData?.growth ?? 0,
      peakOrderingHour: revenueData?.peakOrderingHour ?? "N/A",
      topDish: topDishesData?.[0] ?? null,
      chartData: revenueData?.data ?? [], // Extract the chart data from revenueData
      orderByType: orderByTypeData ?? [],
      topDishes: topDishesData ?? [],
    };

    return <BaseDashboard {...propsForDashboard} />;
  } catch (error) {
    console.error("Dashboard error:", error);
    return <div>Error loading dashboard data.</div>;
  }
}