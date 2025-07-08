"use client";

import { usePathname } from "next/navigation";
import {
  Box,
  HandPlatter,
  LayoutDashboard,
  Search,
  Settings,
  Users,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const items = [
  { title: "Dashboard", url: "/owner", icon: LayoutDashboard },
  { title: "Menu", url: "#", icon: HandPlatter },
  { title: "Employees", url: "/owner/hr", icon: Users },
  { title: "Inventory", url: "#", icon: Box },
  { title: "Search", url: "#", icon: Search },
  { title: "Settings", url: "#", icon: Settings },
];

function normalize(path) {
  return path.replace(/\/+$/, "");
}

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader className="mx-4 text-xl font-bold">Cafe</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const current = normalize(pathname);
                const target = normalize(item.url);

                const isActive =
                  target !== "#" &&
                  (current === target ||
                    (current.startsWith(target) && target !== "/owner"));

                return (
                  <SidebarMenuItem key={item.title} data-active={isActive}>
                    <SidebarMenuButton
                      asChild
                      className={
                        isActive
                          ? "bg-primary/10 text-primary font-semibold"
                          : ""
                      }
                    >
                      <a
                        href={item.url}
                        className="flex items-center space-x-2"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </a>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}