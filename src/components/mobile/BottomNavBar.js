"use client";

import { HandPlatter, Table2, Truck, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function BottomNavBar({ visible = true }) {
  const [showNav, setShowNav] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const router = useRouter();
  const pathname = usePathname();

  const items = [
    { label: "Menu", icon: HandPlatter, path: "/waiter" },
    { label: "Table", icon: Table2, path: "/waiter/tables" },
    { label: "Delivery", icon: Truck, path: "/waiter/delivery" },
    { label: "Settings", icon: Settings, path: "/waiter/settings" },
  ];

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      setShowNav(currentY < lastScrollY || currentY < 10);
      setLastScrollY(currentY);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY]);

  if (!visible || !showNav) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t shadow-md flex justify-around items-center py-2 px-3 transition-transform duration-300">
      {items.map(({ label, icon: Icon, path }) => {
        // FIX: Treat root path `/waiter` differently
        const isActive =
          path === "/waiter"
            ? pathname === "/waiter"
            : pathname.startsWith(path);

        return (
          <button
            key={label}
            onClick={() => router.push(path)}
            aria-label={label}
            className="flex flex-col items-center justify-center gap-1"
          >
            <div
              className={`p-2 rounded-xl transition-colors duration-200 ${
                isActive
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <span
              className={`text-[11px] font-medium ${
                isActive ? "text-primary" : "text-muted-foreground"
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
