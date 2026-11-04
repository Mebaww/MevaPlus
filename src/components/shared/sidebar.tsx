"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HandPlatter,
  Table2,
  UserCircle2,
} from "lucide-react";
import { MdDeliveryDining } from "react-icons/md";
import { WorkspaceNavigator } from "./WorkspaceNavigator";

interface NavItem {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  isReactIcon?: boolean;
}

export default function Sidebar({ visible = true }: { visible?: boolean }) {
  const pathname = usePathname();

  const navItems: NavItem[] = [
    { label: "Menu", icon: HandPlatter, path: "/waiter" },
    { label: "Tables", icon: Table2, path: "/waiter/tables" },
    { label: "Delivery", icon: MdDeliveryDining, path: "/waiter/delivery", isReactIcon: true },
    { label: "Settings", icon: UserCircle2, path: "/waiter/settings" },
  ];

  if (!visible) return null;

  return (
    <div className="bg-card h-screen shadow-md  rounded-r-xl flex flex-col justify-between px-3 py-8 max-w-1/6">
      <nav className="flex flex-col gap-6 items-center">
        {navItems.map(({ label, icon: Icon, path, isReactIcon }) => {
          let isActive = false;

          // Check if the current pathname is an exact match for this nav item's path.
          const isExactMatch = pathname === path;

          if (isExactMatch) {
            isActive = true;
          } else {
          
            const isParentMatch = pathname.startsWith(`${path}/`);

            
            if (isParentMatch) {
              const hasSpecificChildMatch = navItems.some(
                (item) => item.path !== path && pathname.startsWith(item.path) && pathname.length >= item.path.length
              );
              isActive = !hasSpecificChildMatch;
            }
          }

          return (
            <Link
              key={label}
              href={path}
              className={`flex flex-col items-center justify-center gap-1 cursor-pointer px-2 py-3 w-full rounded-2xl transition-all ${
                isActive
                  ? "bg-primary text-white shadow-md"
                  : "text-popover-foreground hover:bg-primary/30 hover:text-card-foreground"
              }`}
            >
              <Icon
                className={`${isReactIcon ? "w-6 h-6" : "w-5 h-5"} ${
                  isActive ? "text-white" : "text-popover-foreground"
                }`}
              />
              <span className="text-xs font-medium">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto w-full pt-4 border-t border-border/40">
        <WorkspaceNavigator variant="sidebar" />
      </div>
    </div>
  );
}