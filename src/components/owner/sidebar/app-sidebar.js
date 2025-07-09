"use client";

import { usePathname } from "next/navigation";
import {
  Box,
  ChevronDown,
  HandPlatter,
  LayoutDashboard,
  Settings,
  Table2,
  TagsIcon,
  Users,
  Utensils,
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
  SidebarMenuSub,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";

import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import React from "react";
import Link from "next/link";

// Helper function to handle trailing slashes
function normalize(path) {
  return path.replace(/\/+$/, "");
}

export function AppSidebar() {
  const pathname = usePathname();
  const mounted = useMounted();

  const isActive = (path) => {
    if (!mounted) return false;
    const normalizedPathname = normalize(pathname);
    const normalizedPath = normalize(path);

    if (normalizedPath === "/owner") {
      return normalizedPathname === normalizedPath;
    }
    return normalizedPathname.startsWith(normalizedPath);
  };

  const [isMenuOpen, setIsMenuOpen] = React.useState(false);

  React.useEffect(() => {
    if (mounted) {
      setIsMenuOpen(isActive("/owner/menu"));
    }
  }, [mounted, pathname]);

  return (
    <Sidebar className={"w-[10rem]"}>
      <SidebarHeader className="mx-4 text-xl font-bold">Cafe</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Dashboard */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href="/owner"
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-white",
                      mounted && isActive("/owner") && "bg-[#7aba9a] text-white"
                    )}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Menu Section with Collapsible */}
              <Collapsible open={isMenuOpen} onOpenChange={setIsMenuOpen} className={"w-full"}>
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      className={cn(
                        "group flex w-full items-center justify-between gap-1",
                        "hover:bg-[#7aba9a] hover:text-white",
                        mounted && isActive("/owner/menu") && "bg-[#7aba9a] text-white"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <HandPlatter className="h-4 w-4" />
                        <span>Menu</span>
                      </div>
                      <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem className={"my-1"}>
                        <Link
                          href="/owner/menu"
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-white",
                            mounted &&
                              isActive("/owner/menu") &&
                              pathname === "/owner/menu" &&
                              "bg-[#7aba9a] text-white"
                          )}
                        >
                          <Utensils className="h-4 w-4" />
                          Foods
                        </Link>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Link
                          href="/owner/menu/categories"
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-white",
                            mounted && isActive("/owner/menu/categories") && "bg-[#7aba9a] text-white"
                          )}
                        >
                          <TagsIcon className="w-4 h-4" />
                          Category
                        </Link>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Link
                          href="/owner/menu/tables"
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-white",
                            mounted && isActive("/owner/menu/tables") && "bg-[#7aba9a] text-white"
                          )}
                        >
                          <Table2 className="h-4 w-4" />
                          Tables
                        </Link>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Employees */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href="/owner/hr"
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-white",
                      mounted && isActive("/owner/hr") && "bg-[#7aba9a] text-white"
                    )}
                  >
                    <Users className="h-4 w-4" />
                    Employees
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Inventory */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href="/owner/inventory"
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-white",
                      mounted && isActive("/owner/inventory") && "bg-[#7aba9a] text-white"
                    )}
                  >
                    <Box className="h-4 w-4" />
                    Inventory
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Settings */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href="/owner/settings"
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-white",
                      mounted && isActive("/owner/settings") && "bg-[#7aba9a] text-white"
                    )}
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
