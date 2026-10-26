"use client";

import { useState } from "react";

import Sidebar from "../shared/sidebar";

import CartDrawer from "../shared/Cart/cartDrawer";
import { useCartStore } from "@/lib/store/cart";
import SmartBoard from "../waiter/smart-board/SmartBoard";
export default function DesktopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  
  const cart = useCartStore((state) => state.cart);
  const hasItems = Object.keys(cart).length > 0;
  
  const [sidebarOpen] = useState(true);

  return (
    <div className="flex h-screen w-screen  bg-background font-poppins overflow-hidden">
      {/* Sidebar */}
      <Sidebar visible={sidebarOpen} />
      {/* Main Area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        <div className="flex flex-1 overflow-hidden">
          {/* Main Page Content */}
          <div
            className={`overflow-y-auto scrollbar-hide mx-2 ${
              hasItems ? "w-11/12" : "w-full"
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
