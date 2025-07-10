"use client";

import { usePathname } from "next/navigation";
import {
  Box,
  ChevronDown,
  HandPlatter,
  LayoutDashboard,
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
  SidebarMenuSub,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"; // Assuming these components are correctly defined elsewhere

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible"; // Assuming these components are correctly defined elsewhere

import { useMounted } from "@/hooks/use-mounted"; // Assuming this hook is correctly defined elsewhere
import { cn } from "@/lib/utils"; // Assuming this utility function is correctly defined elsewhere
import React from "react";
import Link from "next/link";

// Define all routes here as constants for easy management
const ROUTES = {
  dashboard: "/owner",
  menu: "/owner/menu",
  menuCategories: "/owner/menu/categories",
  menuTables: "/owner/menu/tables",
  teamMembers: "/owner/team/",
  teamPermissions: "/owner/team/permissions",
  inventory: "/owner/inventory",
  settings: "/owner/settings",
};

export function AppSidebar() {
  const pathname = usePathname(); // Get the current pathname from Next.js
  const mounted = useMounted(); // Custom hook to check if component is mounted client-side

  // Helper function to normalize paths by removing trailing slashes
  // This ensures consistent path comparisons regardless of trailing slashes
  const normalize = (path) => path.replace(/\/+$/, "");

  // Helper function to determine if a given path is currently active
  // For individual menu items (leaf nodes), it now checks for an exact match.
  const isPathActive = (path) => {
    if (!mounted) return false; // Only check active state after component has mounted
    const normalizedPathname = normalize(pathname);
    const normalizedPath = normalize(path);

    // For all specific links within the sidebar, we want an exact match
    return normalizedPathname === normalizedPath;
  };

  // State to control the open/closed state of the "Menu" collapsible section
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  // State to control the open/closed state of the "Team" collapsible section
  const [isTeamOpen, setIsTeamOpen] = React.useState(false); // Renamed from isEmployeesOpen for clarity

  // useEffect hook to automatically open collapsible sections based on the current URL
  React.useEffect(() => {
    if (mounted) {
      // Determine if the "Menu" section should be open
      // It should be open if any of its sub-routes are active
      const shouldMenuBeOpen =
        isPathActive(ROUTES.menu) ||
        isPathActive(ROUTES.menuCategories) ||
        isPathActive(ROUTES.menuTables);
      setIsMenuOpen(shouldMenuBeOpen);

      // Determine if the "Team" section should be open
      // It should be open if any of its sub-routes are active
      const shouldTeamBeOpen =
        isPathActive(ROUTES.teamMembers) ||
        isPathActive(ROUTES.teamPermissions);
      setIsTeamOpen(shouldTeamBeOpen);
    }
  }, [mounted, pathname]); // Re-run this effect whenever the component mounts or the pathname changes

  // Helper function to determine if a parent collapsible button should be highlighted
  // This is used to apply the 'text-black' class to the parent trigger when any of its children are active.
  const isParentActive = (parentRoute, subRoutes) => {
    if (!mounted) return false;
    const normalizedPathname = normalize(pathname);

    // Check if the parent route itself is active (e.g., /owner/menu) or if any of its sub-routes are active
    return normalizedPathname.startsWith(normalize(parentRoute)) ||
           subRoutes.some(route => normalizedPathname.startsWith(normalize(route)));
  };

  return (
    <Sidebar className={"w-[10rem]"}>
      <SidebarHeader className="mx-4 text-xl font-bold">Cafe</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Dashboard Link */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href={ROUTES.dashboard}
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-black", // Hover styles
                      // Apply active background and text color if dashboard route is active
                      mounted && isPathActive(ROUTES.dashboard) && "bg-[#7aba9a] text-black"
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
                        "hover:bg-[#7aba9a] hover:text-black", // Hover styles
                        // Apply active text color to the parent trigger if any menu-related path is active
                        mounted && isParentActive(ROUTES.menu, [ROUTES.menu, ROUTES.menuCategories, ROUTES.menuTables]) && "text-black"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <HandPlatter className="h-4 w-4" />
                        <span>Menu</span>
                      </div>
                      {/* Chevron icon rotates when the collapsible is open */}
                      <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {/* Dishes Sub-item */}
                      <SidebarMenuSubItem className={"my-1"}>
                        <Link
                          href={ROUTES.menu}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-black",
                            // Apply active background and text color if this specific sub-route is active
                            mounted && isPathActive(ROUTES.menu) && "bg-[#7aba9a] text-black"
                          )}
                        >
                          Dishes
                        </Link>
                      </SidebarMenuSubItem>
                      {/* Categories Sub-item */}
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.menuCategories}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-black",
                            mounted && isPathActive(ROUTES.menuCategories) && "bg-[#7aba9a] text-black"
                          )}
                        >
                          Categories
                        </Link>
                      </SidebarMenuSubItem>
                      {/* Tables Sub-item */}
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.menuTables}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-black",
                            mounted && isPathActive(ROUTES.menuTables) && "bg-[#7aba9a] text-black"
                          )}
                        >
                          Tables
                        </Link>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Team Section with Collapsible */}
              <Collapsible open={isTeamOpen} onOpenChange={setIsTeamOpen} className={"w-full"}>
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      className={cn(
                        "group flex w-full items-center justify-between gap-1",
                        "hover:bg-[#7aba9a] hover:text-black", // Hover styles
                        // Apply active text color to the parent trigger if any team-related path is active
                        mounted && isParentActive(ROUTES.teamMembers, [ROUTES.teamMembers, ROUTES.teamPermissions]) && "text-black"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        <span>Team</span>
                      </div>
                      <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {/* Members Sub-item */}
                      <SidebarMenuSubItem className="my-1">
                        <Link
                          href={ROUTES.teamMembers}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-black",
                            mounted && isPathActive(ROUTES.teamMembers) && "bg-[#7aba9a] text-black"
                          )}
                        >
                          Members
                        </Link>
                      </SidebarMenuSubItem>
                      {/* Permissions Sub-item */}
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.teamPermissions}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5",
                            "hover:bg-[#7aba9a] hover:text-black",
                            mounted && isPathActive(ROUTES.teamPermissions) && "bg-[#7aba9a] text-black"
                          )}
                        >
                          Permissions
                        </Link>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Inventory Link */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href={ROUTES.inventory}
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-black",
                      mounted && isPathActive(ROUTES.inventory) && "bg-[#7aba9a] text-black"
                    )}
                  >
                    <Box className="h-4 w-4" />
                    Inventory
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Settings Link */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href={ROUTES.settings}
                    className={cn(
                      "flex w-full items-center gap-2",
                      "hover:bg-[#7aba9a] hover:text-black",
                      mounted && isPathActive(ROUTES.settings) && "bg-[#7aba9a] text-black"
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
