"use client";

import MenuGrid from "@/components/Home/menu/MenuGrid";
import OngoingOrders from "@/components/Home/orders/onGoingOrders";
import Sidebar from "@/components/shared/sidebar";
import TopBar from "@/components/shared/topbar";
import CartDrawer from "@/components/shared/cartDrawer";
import { useState } from "react";
import { useCartStore } from "../lib/store/cart";

export default function POSDashboard() {
    const cart = useCartStore((s) => s.cart);
  const hasItems = Object.keys(cart).length > 0;


  const [sidebarOpen, setSidebarOpen] = useState(true);
  const toggleSidebar = () => setSidebarOpen((prev) => !prev);

  return (
    <div className="flex h-screen w-screen bg-neutral-100 font-poppins overflow-hidden scrollbar-hide">
    
      <Sidebar visible={sidebarOpen} />

      <div className="flex flex-col flex-1 overflow-hidden">
        <TopBar toggleSidebar={toggleSidebar}  />
         {hasItems && (
      <div className="w-1/4" /> // reserve space equal to cart drawer width
    )}
        <div className="flex flex-1 overflow-hidden">
  
          <div className={`overflow-y-auto p-4 ${hasItems ? "w-3/4" : "w-full"}`}>
           
            <MenuGrid />
          </div>


          {hasItems && (
            <div className="md:w-[240px] lg:w-[280px]">
              <CartDrawer />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
