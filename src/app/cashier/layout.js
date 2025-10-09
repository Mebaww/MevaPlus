"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { 
  menuCache, 
  tableCache, 
  deliveryCache, 
  ongoingOrdersCache 
} from "@/components/indexeddb"
import axios from "axios";

export default function CashierLayout({ children }) {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.user?.restaurantId) {
      // Pre-cache all waiter data when layout loads
      preCacheWaiterData(session.user.restaurantId);
    }
  }, [session]);

  const preCacheWaiterData = async (restaurantId) => {
    try {
      console.log('🔄 Pre-caching waiter data...');
      
      const [menuData, tablesData, deliveryData, ordersData] = await Promise.allSettled([
        axios.get("/api/waiter/dishes"),
        axios.get("/api/waiter/tables"),
        axios.get("/api/waiter/delivery"),
        axios.get("/api/order/get")
      ]);

      // Cache each data type
      if (menuData.status === 'fulfilled') {
        await menuCache.set(menuData.value.data);
        console.log('✅ Menu data pre-cached');
      }

      if (tablesData.status === 'fulfilled') {
        await tableCache.set(tablesData.value.data);
        console.log('✅ Tables data pre-cached');
      }

      if (deliveryData.status === 'fulfilled') {
        await deliveryCache.set(deliveryData.value.data);
        console.log('✅ Delivery data pre-cached');
      }

      if (ordersData.status === 'fulfilled') {
        // Extract ongoing orders for separate cache
        const ongoing = ordersData.value.data.filter(
          order => order.status !== "completed" && order.status !== "cancelled"
        );
        await ongoingOrdersCache.set(ongoing);
        console.log('✅ Orders data pre-cached');
      }

      console.log('🎉 All waiter data pre-cached successfully');

    } catch (error) {
      console.error('❌ Pre-caching failed:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {children}
    </div>
  );
}