"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Box,
  ChefHat,
  ChevronDown,
  HandPlatter,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCogIcon,
  Users,
  BarChart3,
  ClipboardList,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSession, signOut } from "next-auth/react";
import { ModeToggle } from "@/components/mode-toggle";
import { MdPointOfSale } from "react-icons/md";
import { AvatarInitials } from "@/components/shared/avatar-initials";
import { ScrollArea } from "@/components/ui/scroll-area";

const ROUTES = {
  owner: {
    dashboard: "/owner/dashboard",
    menu: "/owner/setup",
    menuCategories: "/owner/setup/categories",
    menuTables: "/owner/setup/tables",
    addons: "/owner/setup/addons",
    teamMembers: "/owner/team/",
    teamPermissions: "/owner/team/permissions",
    inventory: "/owner/inventory",
    inventoryIngredients: "/owner/inventory/ingredients",
    inventoryUnits: "/owner/inventory/units",
    inventoryRecipes: "/owner/inventory/recipes",
    inventoryStocks: "/owner/inventory/stocks",
    settings: "/owner/settings",
  },
  manager: {
    dashboard: "/manager/dashboard",
    menu: "/manager/setup/dishes",
    menuCategories: "/manager/setup/categories",
    menuTables: "/manager/setup/tables",
    addons: "/manager/setup/addons",
    teamMembers: "/manager/setup/team/",
    inventory: "/manager/inventory",
    inventoryIngredients: "/manager/inventory/ingredients",
    inventoryUnits: "/manager/inventory/units",
    inventoryRecipes: "/manager/inventory/recipes",
    inventoryStocks: "/manager/inventory/stocks",
  },
};

const activeClass =
  "bg-primary text-primary-foreground dark:bg-primary/80 dark:text-foreground";
const hoverClass = "hover:bg-accent";

export function AppSidebar({ user }) {
  const pathname = usePathname();
  const mounted = useMounted();
  const router = useRouter();

  const userRole = user?.role;
  const routes = ROUTES[userRole];


  const normalize = (path) => path.replace(/\/+$/, "");
  const isPathActive = (path) => {
    if (!mounted) return false;
    return normalize(pathname) === normalize(path);
  };

  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [isTeamOpen, setIsTeamOpen] = React.useState(false);

  React.useEffect(() => {
    if (mounted) {
      // Menu collapsible logic
      setIsMenuOpen(
        isPathActive(routes.menu) ||
          isPathActive(routes.menuCategories) ||
          isPathActive(routes.menuTables) ||
          isPathActive(routes.addons)
      );

      // Team collapsible logic only for owner
      if (userRole === "owner") {
        setIsTeamOpen(
          isPathActive(routes.teamMembers) ||
            (routes.teamPermissions && isPathActive(routes.teamPermissions))
        );
      }
    }
  }, [mounted, pathname, routes, userRole]);

  const isParentActive = (parentRoute, subRoutes) => {
    if (!mounted) return false;
    const normalizedPathname = normalize(pathname);
    return (
      normalizedPathname.startsWith(normalize(parentRoute)) ||
      subRoutes.some((route) => normalizedPathname.startsWith(normalize(route)))
    );
  };

  const firstname = user?.name?.split(" ")[0] || "Loading ...";

  return (
    <Sidebar className="w-[10rem]">
      <SidebarHeader className="mx-4 flex items-center justify-between text-xl font-bold">
        <span>{user?.restaurantName}</span>
        <ModeToggle />
      </SidebarHeader>
      <SidebarContent className="flex-1 p-0">
        <ScrollArea className="h-[calc(100vh-9rem)]">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {/* Dashboard/Overview */}
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <Link
                      href={routes.dashboard}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                        hoverClass,
                        mounted && isPathActive(routes.dashboard) && activeClass
                      )}
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Overview
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                {/* Menu Collapsible */}
                <Collapsible open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        className={cn(
                          "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                          hoverClass,
                          mounted &&
                            isParentActive(routes.menu, [
                              routes.menu,
                              routes.menuCategories,
                              routes.menuTables,
                              routes.addons,
                            ]) &&
                            activeClass
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <ChefHat className="h-4 w-4" />
                          <span>{userRole === "owner" ? "Setup" : "Menu"}</span>
                        </div>
                        <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem>
                          <Link
                            href={routes.menuCategories}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.menuCategories) &&
                                activeClass
                            )}
                          >
                            Categories
                          </Link>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                          <Link
                            href={routes.menu}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.menu) &&
                                activeClass
                            )}
                          >
                            Dishes
                          </Link>
                        </SidebarMenuSubItem>

                        <SidebarMenuSubItem>
                          <Link
                            href={routes.menuTables}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.menuTables) &&
                                activeClass
                            )}
                          >
                            Tables
                          </Link>
                        </SidebarMenuSubItem>

                        {/* Addons for both owner and manager */}
                        <SidebarMenuSubItem>
                          <Link
                            href={routes.addons}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.addons) &&
                                activeClass
                            )}
                          >
                            Addons
                          </Link>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>

                {/* Team Management */}
                {userRole === "owner" ? (
                  // Owner: Collapsible Team menu
                  <Collapsible open={isTeamOpen} onOpenChange={setIsTeamOpen}>
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          className={cn(
                            "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isParentActive(
                                routes.teamMembers,
                                routes.teamPermissions
                                  ? [routes.teamMembers, routes.teamPermissions]
                                  : [routes.teamMembers]
                              ) &&
                              activeClass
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
                          <SidebarMenuSubItem>
                            <Link
                              href={routes.teamMembers}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                                hoverClass,
                                mounted &&
                                  isPathActive(routes.teamMembers) &&
                                  activeClass
                              )}
                            >
                              Members
                            </Link>
                          </SidebarMenuSubItem>
                          {/* Permissions only for owner */}
                          {routes.teamPermissions && (
                            <SidebarMenuSubItem>
                              <Link
                                href={routes.teamPermissions}
                                className={cn(
                                  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                                  hoverClass,
                                  mounted &&
                                    isPathActive(routes.teamPermissions) &&
                                    activeClass
                                )}
                              >
                                Permissions
                              </Link>
                            </SidebarMenuSubItem>
                          )}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                ) : (
                  // Manager: Simple Team link
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild>
                      <Link
                        href={routes.teamMembers}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                          hoverClass,
                          mounted &&
                            isPathActive(routes.teamMembers) &&
                            activeClass
                        )}
                      >
                        <Users className="h-4 w-4" />
                        Team
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}

                {/* Inventory */}
                <Collapsible>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        className={cn(
                          "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                          hoverClass,
                          mounted &&
                            isParentActive(routes.inventory, [
                              routes.inventoryIngredients,
                              routes.inventoryUnits,

                              routes.inventoryRecipes,
                              routes.inventoryStocks,
                            ]) &&
                            activeClass
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <Box className="h-4 w-4" />
                          <span>Inventory</span>
                        </div>
                        <ChevronDown className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem>
                          <Link
                            href={routes.inventory}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.inventory) &&
                                activeClass
                            )}
                          >
                            Overview
                          </Link>
                        </SidebarMenuSubItem>

                        <SidebarMenuSubItem>
                          <Link
                            href={routes.inventoryIngredients}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.inventoryIngredients) &&
                                activeClass
                            )}
                          >
                            Ingredients
                          </Link>
                        </SidebarMenuSubItem>

                        <SidebarMenuSubItem>
                          <Link
                            href={routes.inventoryUnits}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.inventoryUnits) &&
                                activeClass
                            )}
                          >
                            Units
                          </Link>
                        </SidebarMenuSubItem>

                      
                        <SidebarMenuSubItem>
                          <Link
                            href={routes.inventoryRecipes}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.inventoryRecipes) &&
                                activeClass
                            )}
                          >
                            Recipes
                          </Link>
                        </SidebarMenuSubItem>

                        <SidebarMenuSubItem>
                          <Link
                            href={routes.inventoryStocks}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.inventoryStocks) &&
                                activeClass
                            )}
                          >
                            Stocks
                          </Link>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>

                {/* Settings - Only for owner */}
                {userRole === "owner" && routes.settings && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild>
                      <Link
                        href={routes.settings}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                          hoverClass,
                          mounted &&
                            isPathActive(routes.settings) &&
                            activeClass
                        )}
                      >
                        <Settings className="h-4 w-4" />
                        Settings
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </ScrollArea>
      </SidebarContent>

      <SidebarFooter className="border-t p-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger className="w-full border rounded-lg bg-card dark:bg-accent">
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer",
                hoverClass
              )}
            >
              <Avatar className="">
                <AvatarImage
                  src={user?.logo}
                  alt="User avatar"
                  className={"h-8 w-8"}
                />
                <AvatarFallback>
                  <AvatarInitials name={user?.name} size={30} />
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col text-left text-sm leading-tight">
                <span className="font-medium">{firstname}</span>
                <span className="text-xs text-muted-foreground capitalize">
                  {userRole}
                </span>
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
              <a href="/waiter">
                <div className="flex gap-2">
                  <MdPointOfSale className="text-foreground" />
                  POS
                </div>
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() =>
                signOut({ redirect: false }).then(() => router.push("/login"))
              }
            >
              <div className="flex gap-2">
                <LogOut className="text-foreground" />
                Logout
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
