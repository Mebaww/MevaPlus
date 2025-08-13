"use client";

import { usePathname, useRouter } from "next/navigation";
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
  SidebarFooter,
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
} from "@/components/ui/collapsible";

import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import React from "react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSession, signOut } from "next-auth/react";
import { ModeToggle } from "@/components/mode-toggle";

const ROUTES = {
  dashboard: "/owner/dashboard",
  menu: "/owner/menu",
  menuCategories: "/owner/menu/categories",
  menuTables: "/owner/menu/tables",
  addons: "/owner/menu/addons",
  teamMembers: "/owner/team/",
  teamPermissions: "/owner/team/permissions",
  inventory: "/owner/inventory",
  settings: "/owner/settings",
};

export function AppSidebar() {
  const pathname = usePathname(); // Get the current pathname from Next.js
  const mounted = useMounted(); // Custom hook to check if component is mounted client-side
  const router = useRouter()
  const normalize = (path) => path.replace(/\/+$/, "");

  const isPathActive = (path) => {
    if (!mounted) return false; // Only check active state after component has mounted
    const normalizedPathname = normalize(pathname);
    const normalizedPath = normalize(path);

    // For all specific links within the sidebar, we want an exact match
    return normalizedPathname === normalizedPath;
  };

  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [isTeamOpen, setIsTeamOpen] = React.useState(false);

  React.useEffect(() => {
    if (mounted) {
      const shouldMenuBeOpen =
        isPathActive(ROUTES.menu) ||
        isPathActive(ROUTES.menuCategories) ||
        isPathActive(ROUTES.menuTables);
      setIsMenuOpen(shouldMenuBeOpen);

      const shouldTeamBeOpen =
        isPathActive(ROUTES.teamMembers) ||
        isPathActive(ROUTES.teamPermissions);
      setIsTeamOpen(shouldTeamBeOpen);
    }
  }, [mounted, pathname]); // Re-run this effect whenever the component mounts or the pathname changes

  const isParentActive = (parentRoute, subRoutes) => {
    if (!mounted) return false;
    const normalizedPathname = normalize(pathname);

    return (
      normalizedPathname.startsWith(normalize(parentRoute)) ||
      subRoutes.some((route) => normalizedPathname.startsWith(normalize(route)))
    );
  };
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <Sidebar className={"w-[10rem]"}>
      <SidebarHeader className="mx-4 text-xl font-bold">
        {user?.businessName}
        <ModeToggle />
      </SidebarHeader>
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
                      "hover:bg-[#7aba9a] hover:text-accent-foreground", // Hover styles
                      // Apply active background and text color if dashboard route is active
                      mounted &&
                        isPathActive(ROUTES.dashboard) &&
                        "bg-[#7aba9a] text-accent-foreground"
                    )}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Menu Section with Collapsible */}
              <Collapsible
                open={isMenuOpen}
                onOpenChange={setIsMenuOpen}
                className={"w-full"}
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      className={cn(
                        "group flex w-full items-center justify-between gap-1",
                        "hover:bg-[#7aba9a] hover:text-accent-foreground", // Hover styles
                        // Apply active text color to the parent trigger if any menu-related path is active
                        mounted &&
                          isParentActive(ROUTES.menu, [
                            ROUTES.menu,
                            ROUTES.menuCategories,
                            ROUTES.menuTables,
                          ]) &&
                          "text-accent-foreground"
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
                            "hover:bg-[#7aba9a] hover:text-accent-foreground",
                            // Apply active background and text color if this specific sub-route is active
                            mounted &&
                              isPathActive(ROUTES.menu) &&
                              "bg-[#7aba9a] text-accent-foreground"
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
                            "hover:bg-[#7aba9a] hover:text-accent-foreground",
                            mounted &&
                              isPathActive(ROUTES.menuCategories) &&
                              "bg-[#7aba9a] text-accent-foreground"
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
                            "hover:bg-[#7aba9a] hover:text-accent-foreground",
                            mounted &&
                              isPathActive(ROUTES.menuTables) &&
                              "bg-[#7aba9a] text-accent-foreground"
                          )}
                        >
                          Tables
                        </Link>
                        <Link
                          href={ROUTES.addons}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-2",
                            "hover:bg-[#7aba9a] hover:text-accent-foreground",
                            mounted &&
                              isPathActive(ROUTES.addons) &&
                              "bg-[#7aba9a] text-accent-foreground"
                          )}
                        >
                          Addons
                        </Link>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Team Section with Collapsible */}
              <Collapsible
                open={isTeamOpen}
                onOpenChange={setIsTeamOpen}
                className={"w-full"}
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      className={cn(
                        "group flex w-full items-center justify-between gap-1",
                        "hover:bg-[#7aba9a] hover:text-accent-foreground", // Hover styles
                        // Apply active text color to the parent trigger if any team-related path is active
                        mounted &&
                          isParentActive(ROUTES.teamMembers, [
                            ROUTES.teamMembers,
                            ROUTES.teamPermissions,
                          ]) &&
                          "text-accent-foreground"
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
                            "hover:bg-[#7aba9a] hover:text-accent-foreground",
                            mounted &&
                              isPathActive(ROUTES.teamMembers) &&
                              "bg-[#7aba9a] text-accent-foreground"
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
                            "hover:bg-[#7aba9a] hover:text-accent-foreground",
                            mounted &&
                              isPathActive(ROUTES.teamPermissions) &&
                              "bg-[#7aba9a] text-accent-foreground"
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
                      "hover:bg-[#7aba9a] hover:text-accent-foreground",
                      mounted &&
                        isPathActive(ROUTES.inventory) &&
                        "bg-[#7aba9a] text-accent-foreground"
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
                      "hover:bg-[#7aba9a] hover:text-accent-foreground",
                      mounted &&
                        isPathActive(ROUTES.settings) &&
                        "bg-[#7aba9a] text-accent-foreground"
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
        <SidebarFooter></SidebarFooter>
      </SidebarContent>
      <SidebarFooter className="border-t p-3">
        <DropdownMenu>
          <DropdownMenuTrigger className="w-full">
            <div className="flex items-center border-1 bg-sidebar-sidebartext-accent-foreground-foreground dark:bg-sidebar-accent gap-2 rounded-lg px-2 py-1.5 transition hover:bg-[#7aba9a] cursor-pointer">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.logo} alt="User avatar" />
                <AvatarFallback>ME</AvatarFallback>
              </Avatar>
              <div className="flex flex-col text-left text-sm leading-tight">
                <span className="font-medium">{user?.name}</span>
                <span className="text--foreground text-xs">{user?.role}</span>
              </div>
              <ChevronDown className="h-4 w-4 ml-auto transition-transform duration-200" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-48"
            side="top"
            align="end"
            sideOffset={8}
          >
            <DropdownMenuItem asChild>
              <a href="/waiter">Pos</a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/owner/settings">Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                signOut({ redirect: false }).then(() => router.push("/login"));
              }}
            >
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
