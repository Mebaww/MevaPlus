"use client";

import { useEffect, useState } from "react";

import Sidebar from "../shared/sidebar";
import TopBar from "../shared/topbar";
import CartDrawer from "../shared/Cart/cartDrawer";
import { useCartStore } from "@/lib/store/cart";
import SmartBoard from "../Home/Smart Board/SmartBoard";
import Categories from "../shared/categories";
export default function DesktopLayout({ children }) {
  
  const cart = useCartStore((state) => state.cart);
  const hasItems = Object.keys(cart).length > 0;
  
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex h-screen w-screen  bg-neutral-50 font-poppins overflow-hidden">
      {/* Sidebar */}
      <Sidebar visible={sidebarOpen} />
      {/* Main Area */}
      <div className="flex flex-col flex-1 overflow-hidden">
      
        <div className="flex flex-1 overflow-hidden">
          {/* Main Page Content */}
          <div
            className={`overflow-y-auto scrollbar-hide mx-4 ${
              hasItems ? "w-3/4" : "w-full"
            }`}
          >
            {children}
          </div>

          <div className="md:w-[240px] lg:w-[350px] h-screen">
            {hasItems ? <CartDrawer /> : <SmartBoard />}
          </div>
        </div>
      </div>
    </div>
  );
}
