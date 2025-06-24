"use client";

import { useEffect, useState } from "react";

import Sidebar from "../shared/sidebar";
import TopBar from "../shared/topbar";
import CartDrawer from "../shared/Cart/cartDrawer";
import { useCartStore } from "@/lib/store/cart";
import Categories from "../shared/categories";

export default function DesktopLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const toggleSidebar = () => setSidebarOpen((prev) => !prev);

  return (
    <div className="flex h-screen w-screen bg-neutral-100 font-poppins overflow-hidden">
      {/* Sidebar */}
      <Sidebar visible={sidebarOpen} />

      {/* Main Area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        <Categories />
        <div className="flex flex-1 overflow-hidden">
          {/* Main Page Content */}
          <div className={"overflow-y-auto p-4  w-3/4"}>{children}</div>
          {/* Cart Drawer */}
          <div className="md:w-[240px] lg:w-[270px]">
            <CartDrawer />
          </div>
        </div>
      </div>
    </div>
  );
}
