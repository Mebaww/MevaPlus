"use client";

import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Package,
  DollarSign,
  Utensils,
  BadgePercent,
  ClipboardList,
  BarChart2,
  Settings,
} from "lucide-react";
import TopBar from "@/components/owner/topBarOwner";

const cards = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/owner/overview" },
  { label: "HR", icon: Users, href: "/owner/hr" },
  { label: "Inventory", icon: Package, href: "/owner/inventory" },
  { label: "Finance", icon: DollarSign, href: "/owner/finance" },
  { label: "Menu", icon: Utensils, href: "/owner/menu" },
  { label: "Discounts", icon: BadgePercent, href: "/owner/discounts" },
  { label: "Reports", icon: BarChart2, href: "/owner/reports" },
  { label: "Orders", icon: ClipboardList, href: "/owner/orders" },
  { label: "Settings", icon: Settings, href: "/owner/settings" },
];

export default function OwnerDashboardPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      {/* Sticky TopBar */}
      <TopBar />

      {/* Page content */}
      <main className="flex-1 flex flex-col items-center px-4 py-6 sm:py-10">
        <h1 className="text-3xl sm:text-4xl font-bold text-primary mb-8 text-center">
         
        </h1>

        <div className="w-full max-w-5xl grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
          {cards.map(({ label, icon: Icon, href }) => (
            <button
              key={label}
              onClick={() => router.push(href)}
              className="bg-white rounded-2xl shadow-md hover:shadow-lg transition-all border border-gray-200 p-5 flex flex-col items-center text-center group cursor-pointer"
            >
              <div className="w-14 h-14 mb-3 rounded-full bg-primary text-accent flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                <Icon className="w-6 h-6" />
              </div>
              <span className="text-sm font-semibold text-primary">
                {label}
              </span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

// [#F0B949]
