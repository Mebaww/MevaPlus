"use client";

import { usePathname } from "next/navigation";
import {
  Box,
  ChevronDown,
  HandPlatter,
  LayoutDashboard,
  Settings,
  Tags,
  Users,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils"; // 👈 Import the cn utility

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";

// Helper function to handle trailing slashes
function normalize(path) {
  return path.replace(/\/+$/, "");
}

export function AppSidebar() {
  const pathname = usePathname();

  // This function now correctly checks for an exact match for the dashboard
  // and partial matches for parent routes like /owner/menu.
  const isActive = (path) => {
    const normalizedPathname = normalize(pathname);
    const normalizedPath = normalize(path);
    if (normalizedPath === "/owner") {
      return normalizedPathname === normalizedPath;
    }
    return normalizedPathname.startsWith(normalizedPath);
  };

  return (
    <Sidebar className={'w-[10rem]'}>
      <SidebarHeader className="mx-4 text-xl font-bold">Cafe</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Dashboard */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a
                    href="/owner"
                    className={cn(
                      "flex w-full items-center gap-2",
                      isActive("/owner") && "bg-accent text-accent-foreground" // 🎨 Active Style
                    )}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* --- Menu Section with Collapsible --- */}
              <Collapsible defaultOpen={isActive("/owner/menu")} className={'w-[9.2rem]'}>
                <SidebarMenuItem className={'w-full'}>
                  <CollapsibleTrigger asChild>
                    {/* Add group class for icon rotation */}
                    <SidebarMenuButton className="group flex w-full items-center justify-between gap-1">
                      <div className="flex items-center gap-2">
                        <HandPlatter className="h-4 w-4" />
                        <span>Menu</span>
                      </div>
                      {/* 👇 Arrow Icon */}
                      <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem className={"my-1 "}>
                        <a
                          href="/owner/menu"
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent",
                            isActive("/owner/menu") && !isActive("/owner/menu/categories") && "bg-accent text-accent-foreground" // 🎨 Active Style
                          )}
                        >
                          <Utensils className="h-4 w-4" />
                          Foods
                        </a>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <a
                          href="/owner/menu/categories"
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent",
                            isActive("/owner/menu/categories") && "bg-accent text-accent-foreground" // 🎨 Active Style
                          )}
                        >
                          <Tags className="h-4 w-4" />
                          Categories
                        </a>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Employees */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a
                    href="/owner/hr"
                    className={cn(
                      "flex w-full items-center gap-2",
                      isActive("/owner/hr") && "bg-accent text-accent-foreground" // 🎨 Active Style
                    )}
                  >
                    <Users className="h-4 w-4" />
                    Employees
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Inventory */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a
                    href="/owner/inventory"
                    className={cn(
                      "flex w-full items-center gap-2",
                      isActive("/owner/inventory") && "bg-accent text-accent-foreground" // 🎨 Active Style
                    )}
                  >
                    <Box className="h-4 w-4" />
                    Inventory
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Settings */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a
                    href="/owner/settings"
                    className={cn(
                      "flex w-full items-center gap-2",
                      isActive("/owner/settings") && "bg-accent text-accent-foreground" // 🎨 Active Style
                    )}
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}