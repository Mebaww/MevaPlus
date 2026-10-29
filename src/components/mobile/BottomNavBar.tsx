"use client";

import type { LucideIcon } from "lucide-react";
import { HandPlatter, Table2, Truck, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";

interface NavItem {
  label: string;
  icon: LucideIcon;
  path: string;
}

export default function BottomNavBar({ visible = true }: { visible?: boolean }) {
  const [showNav, setShowNav] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  const items: NavItem[] = [
    { label: "Menu", icon: HandPlatter, path: "/waiter" },
    { label: "Table", icon: Table2, path: "/waiter/tables" },
    { label: "Delivery", icon: Truck, path: "/waiter/delivery" },
    { label: "Settings", icon: Settings, path: "/waiter/settings" },
  ];


const lastScrollY = useRef(0);

useEffect(() => {
  const handleScroll = () => {
    const currentY = window.scrollY;
    setShowNav(currentY < lastScrollY.current || currentY < 10);
    lastScrollY.current = currentY;
  };

  window.addEventListener("scroll", handleScroll);
  return () => window.removeEventListener("scroll", handleScroll);
}, []);

  if (!visible || !showNav) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-card border-t shadow-md flex justify-around items-center py-2 px-3 transition-transform duration-300">
      {items.map(({ label, icon: Icon, path }) => {
        // FIX: Treat root path `/waiter` differently
        const isActive =
          path === "/waiter"
            ? pathname === "/waiter"
            : pathname.startsWith(path);

        return (
          <button
            key={label}
            type="button"
            onClick={() => router.push(path)}
            aria-label={label}
            className="flex flex-col items-center justify-center gap-1"
          >
            <div
              className={`p-2 rounded-xl transition-colors duration-200 ${
                isActive
                  ? "bg-primary text-white"
                  : "text-muted-foreground hover:bg-primary/30 hover:text-card-foreground"
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <span
              className={`text-[11px] font-medium ${
                isActive ? "text-foreground" : "text-muted-foreground"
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
