"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "next-auth";
import {
  Box,
  ChefHat,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
} from "lucide-react";
import { MdPointOfSale } from "react-icons/md";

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
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ModeToggle } from "@/components/mode-toggle";
import { AvatarInitials } from "@/components/shared/avatar-initials";
import { useMounted } from "@/hooks/use-mounted";
import { logout } from "@/lib/logout";
import { cn } from "@/lib/utils";

type SidebarRole = "owner" | "manager";

interface RoleRoutes {
  dashboard: string;
  menu: string;
  menuCategories: string;
  menuTables: string;
  addons: string;
  recipes?: string;
  teamMembers: string;
  inventory?: string;
  inventoryUnits?: string;
  inventoryStocks?: string;
  inventoryPurchases?: string;
  settings?: string;
}

const ROUTES: Record<SidebarRole, RoleRoutes> = {
  owner: {
    dashboard: "/owner/dashboard",
    menu: "/owner/setup",
    menuCategories: "/owner/setup/categories",
    menuTables: "/owner/setup/tables",
    addons: "/owner/setup/addons",
    recipes: "/owner/setup/recipes",
    teamMembers: "/owner/team",
    inventory: "/owner/inventory",
    inventoryUnits: "/owner/inventory/units",
    inventoryStocks: "/owner/inventory/stocks",
    inventoryPurchases: "/owner/inventory/purchases",
    settings: "/owner/settings",
  },
  manager: {
    dashboard: "/manager/dashboard",
    menu: "/manager/setup/dishes",
    menuCategories: "/manager/setup/categories",
    menuTables: "/manager/setup/tables",
    addons: "/manager/setup/addons",
    teamMembers: "/manager/setup/team",
  },
};

const ACTIVE_CLASS =
  "bg-primary text-primary-foreground dark:bg-primary/80 dark:text-foreground";
const HOVER_CLASS = "hover:bg-accent";

interface AppSidebarProps {
  user?: Session["user"] | null;
}

export function AppSidebar({ user }: AppSidebarProps) {
  const pathname = usePathname();
  const mounted = useMounted();
  const router = useRouter();

  const userRole: SidebarRole = user?.role === "manager" ? "manager" : "owner";
  const routes = ROUTES[userRole];

  const normalize = React.useCallback(
    (path: string) => path.replace(/\/+$/, ""),
    []
  );

  const isPathActive = React.useCallback(
    (path: string) => {
      if (!mounted || !path) return false;
      return normalize(pathname) === normalize(path);
    },
    [mounted, pathname, normalize]
  );

  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [isTeamOpen, setIsTeamOpen] = React.useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = React.useState(false);

  React.useEffect(() => {
    if (!mounted) return;

    setIsMenuOpen(
      [
        routes.menu,
        routes.menuCategories,
        routes.menuTables,
        routes.addons,
        routes.recipes,
      ]
        .filter((route): route is string => Boolean(route))
        .some((route) => isPathActive(route))
    );

    if (userRole === "owner") {
      setIsTeamOpen(isPathActive(routes.teamMembers));
    }

    if (routes.inventory) {
      setIsInventoryOpen(
        [
          routes.inventory,
          routes.inventoryUnits,
          routes.inventoryStocks,
          routes.inventoryPurchases,
        ]
          .filter((route): route is string => Boolean(route))
          .some((route) => isPathActive(route))
      );
    }
  }, [mounted, routes, userRole, isPathActive]);

  const isParentActive = (parentRoute: string, subRoutes: string[]) => {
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

      <SidebarContent>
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
                      HOVER_CLASS,
                      mounted && isPathActive(routes.dashboard) && ACTIVE_CLASS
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
                        HOVER_CLASS,
                        mounted &&
                          isParentActive(
                            routes.menu,
                            [
                              routes.menu,
                              routes.menuCategories,
                              routes.menuTables,
                              routes.addons,
                              routes.recipes,
                            ].filter((route): route is string => Boolean(route))
                          ) &&
                          ACTIVE_CLASS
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
                            HOVER_CLASS,
                            mounted &&
                              isPathActive(routes.menuCategories) &&
                              ACTIVE_CLASS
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
                            HOVER_CLASS,
                            mounted && isPathActive(routes.menu) && ACTIVE_CLASS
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
                            HOVER_CLASS,
                            mounted &&
                              isPathActive(routes.menuTables) &&
                              ACTIVE_CLASS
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
                            HOVER_CLASS,
                            mounted && isPathActive(routes.addons) && ACTIVE_CLASS
                          )}
                        >
                          Addons
                        </Link>
                      </SidebarMenuSubItem>

                      {routes.recipes && (
                        <SidebarMenuSubItem>
                          <Link
                            href={routes.recipes}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              HOVER_CLASS,
                              mounted &&
                                isPathActive(routes.recipes) &&
                                ACTIVE_CLASS
                            )}
                          >
                            Recipes
                          </Link>
                        </SidebarMenuSubItem>
                      )}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Team Management */}
              {userRole === "owner" ? (
                <Collapsible open={isTeamOpen} onOpenChange={setIsTeamOpen}>
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        className={cn(
                          "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                          HOVER_CLASS,
                          mounted &&
                            isParentActive(routes.teamMembers, [
                              routes.teamMembers,
                            ]) &&
                            ACTIVE_CLASS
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
                              HOVER_CLASS,
                              mounted &&
                                isPathActive(routes.teamMembers) &&
                                ACTIVE_CLASS
                            )}
                          >
                            Members
                          </Link>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              ) : (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <Link
                      href={routes.teamMembers}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                        HOVER_CLASS,
                        mounted &&
                          isPathActive(routes.teamMembers) &&
                          ACTIVE_CLASS
                      )}
                    >
                      <Users className="h-4 w-4" />
                      Team
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              {/* Inventory */}
              {routes.inventory && (
                <Collapsible
                  open={isInventoryOpen}
                  onOpenChange={setIsInventoryOpen}
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton
                        className={cn(
                          "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                          HOVER_CLASS,
                          mounted &&
                            isParentActive(
                              routes.inventory,
                              [
                                routes.inventoryUnits,
                                routes.inventoryStocks,
                                routes.inventoryPurchases,
                              ].filter(
                                (route): route is string => Boolean(route)
                              )
                            ) &&
                            ACTIVE_CLASS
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
                              HOVER_CLASS,
                              mounted &&
                                isPathActive(routes.inventory) &&
                                ACTIVE_CLASS
                            )}
                          >
                            Overview
                          </Link>
                        </SidebarMenuSubItem>
                        {routes.inventoryUnits && (
                          <SidebarMenuSubItem>
                            <Link
                              href={routes.inventoryUnits}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                                HOVER_CLASS,
                                mounted &&
                                  isPathActive(routes.inventoryUnits) &&
                                  ACTIVE_CLASS
                              )}
                            >
                              Units
                            </Link>
                          </SidebarMenuSubItem>
                        )}
                        {routes.inventoryStocks && (
                          <SidebarMenuSubItem>
                            <Link
                              href={routes.inventoryStocks}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                                HOVER_CLASS,
                                mounted &&
                                  isPathActive(routes.inventoryStocks) &&
                                  ACTIVE_CLASS
                              )}
                            >
                              Stocks
                            </Link>
                          </SidebarMenuSubItem>
                        )}
                        {routes.inventoryPurchases && (
                          <SidebarMenuSubItem>
                            <Link
                              href={routes.inventoryPurchases}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                                HOVER_CLASS,
                                mounted &&
                                  isPathActive(routes.inventoryPurchases) &&
                                  ACTIVE_CLASS
                              )}
                            >
                              Purchases
                            </Link>
                          </SidebarMenuSubItem>
                        )}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              )}

              {/* Settings - Only for owner */}
              {userRole === "owner" && routes.settings && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <Link
                      href={routes.settings}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                        HOVER_CLASS,
                        mounted && isPathActive(routes.settings) && ACTIVE_CLASS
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
      </SidebarContent>

      <SidebarFooter className="border-t p-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger className="w-full border rounded-lg bg-card dark:bg-accent">
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer",
                HOVER_CLASS
              )}
            >
              <Avatar className="">
                <AvatarImage
                  src={user?.logo ?? undefined}
                  alt="User avatar"
                  className="h-8 w-8"
                />
                <AvatarFallback>
                  <AvatarInitials name={user?.name} size={30} />
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col text-left text-sm leading-tight">
                <span className="font-medium">{firstname}</span>
                <span className="text-xs text-muted-foreground capitalize">
                  {user?.role}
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
            <DropdownMenuItem onClick={() => void logout(router)}>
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
