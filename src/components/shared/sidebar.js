"use client";

import { HandPlatter, Table2, Truck, LogOut, UserCircle2 } from "lucide-react";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export default function Sidebar({ visible = true }) {
  const router = useRouter();
  const pathname = usePathname();

  // Determine active tab from current route
  const [active, setActive] = useState("Menu");

  useEffect(() => {
    if (pathname === "/") setActive("Menu");
    else if (pathname.startsWith("/tables")) setActive("Tables");
    else if (pathname.startsWith("/delivery")) setActive("Delivery");
  }, [pathname]);

  const navItems = [
    { label: "Menu", icon: HandPlatter, path: "/" },
    { label: "Tables", icon: Table2, path: "/tables" },
    { label: "Delivery", icon: Truck, path: "/delivery" },
    {label: "settings", icon: UserCircle2, path: "/settings" },
  ];

  if (!visible) return null;

  return (
    <div className="bg-white h-screen shadow-md rounded-2xl flex flex-col justify-between px-3 py-8 w-22">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-10">
          
        </div>

        <nav className="flex flex-col gap-6 items-center">
          {navItems.map(({ label, icon: Icon, path }) => (
            <button
              key={label}
              onClick={() => router.push(path)}
              className={`flex flex-col items-center justify-center gap-1 cursor-pointer px-2 py-3 w-full rounded-2xl transition-all ${
                active === label
                  ? "bg-primary text-white shadow-md"
                  : "text-gray-600 hover:bg-primary/10 hover:text-primary"
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  active === label ? "text-white" : "text-gray-600"
                }`}
              />
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Quick Switch */}
     
    </div>
  );
}
