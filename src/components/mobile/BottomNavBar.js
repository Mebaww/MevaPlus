"use client";

import { HandPlatter, Table2, Truck, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function BottomNavBar({ visible = true }) {
  const [active, setActive] = useState("Menu");
  const [showNav, setShowNav] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const router = useRouter();
  const pathname = usePathname();

  const items = [
    { label: "Menu", icon: HandPlatter, path: "/" },
    { label: "Table", icon: Table2, path: "/tables" },
    { label: "Delivery", icon: Truck, path: "/delivery" },
    { label: "Settings", icon: Settings, path: "/settings" },
  ];

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      setShowNav(currentY < lastScrollY || currentY < 10); // Show if scrolling up or near top
      setLastScrollY(currentY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

 useEffect(() => {
  const matched = items.find((item) => pathname === item.path);
  if (matched) setActive(matched.label);
}, [pathname]);

  if (!visible || !showNav) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t shadow-md flex justify-around items-center py-2 px-3 transition-transform duration-300">
      {items.map(({ label, icon: Icon, path }) => {
        const isActive = active === label;
        return (
          <button
            key={label}
            onClick={() => router.push(path)}
            className="flex flex-col items-center justify-center gap-1"
          >
            <div
              className={`p-2 rounded-xl transition-all ${
                isActive ? "bg-primary text-white" : "text-gray-500"
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <span
              className={`text-[11px] font-medium ${
                isActive ? "text-primary" : "text-gray-500"
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
