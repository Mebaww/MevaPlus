"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HandPlatter,
  Table2,
  Truck,
  UserCircle2,
} from "lucide-react";
import { MdDeliveryDining } from "react-icons/md";

export default function Sidebar({ visible = true }) {
  const pathname = usePathname();

  const navItems = [
    { label: "Menu", icon: HandPlatter, path: "/dashboard/waiter" },
    { label: "Tables", icon: Table2, path: "/dashboard/waiter/tables" },
    { label: "Delivery", icon: MdDeliveryDining, path: "/dashboard/waiter/delivery", isReactIcon: true },
    { label: "Settings", icon: UserCircle2, path: "/dashboard/waiter/settings" },
  ];

  if (!visible) return null;

  return (
    <div className="bg-white h-screen shadow-md rounded-2xl flex flex-col justify-between px-3 py-8 w-22">
      <nav className="flex flex-col gap-6 items-center">
        {navItems.map(({ label, icon: Icon, path, isReactIcon }) => {
          let isActive = false;

          // Check if the current pathname is an exact match for this nav item's path.
          const isExactMatch = pathname === path;

          if (isExactMatch) {
            isActive = true;
          } else {
            // If not an exact match, check if this nav item's path is a prefix
            // of the current pathname (meaning the current path is a child route).
            // Example: path='/dashboard/waiter', pathname='/dashboard/waiter/tables'
            const isParentMatch = pathname.startsWith(`${path}/`);

            // If it's a parent match, ensure no *other* explicit nav item
            // is an exact match for the current pathname. This prevents
            // both 'Menu' and 'Tables' from being active when on '/dashboard/waiter/tables'.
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
                  : "text-gray-600 hover:bg-primary/10 hover:text-primary"
              }`}
            >
              <Icon
                className={`${isReactIcon ? "w-6 h-6" : "w-5 h-5"} ${
                  isActive ? "text-white" : "text-gray-600"
                }`}
              />
              <span className="text-xs font-medium">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}