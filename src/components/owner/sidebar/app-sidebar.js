"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Box,
  ChefHat,
  ChevronDown,
  LayoutDashboard,
  LogOut,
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

    // Setup
    menu: "/owner/setup/dishes",
    menuCategories: "/owner/setup/categories",
    menuTables: "/owner/setup/tables",
    addons: "/owner/setup/addons",
    recipes: "/owner/setup/recipes",
    recipeIngredients: "/owner/setup/recipes/ingredients",
    // Team
    teamMembers: "/owner/team/",
    teamPermissions: "/owner/team/permissions",
    // Inventory
    inventory: "/owner/inventory",
    inventoryUnits: "/owner/inventory/units",
    inventoryStocks: "/owner/inventory/stocks",
    inventoryPurchases: "/owner/inventory/purchases",
    settings: "/owner/settings",
  },

  manager: {
    dashboard: "/manager/dashboard",

    // Setup
    menu: "/manager/setup/dishes",
    menuCategories: "/manager/setup/categories",
    menuTables: "/manager/setup/tables",
    addons: "/manager/setup/addons",
    recipes: "/manager/setup/recipes",
    recipeIngredients: "/manager/setup/recipes/ingredients",

    // Team
    teamMembers: "/manager/setup/team/",

    // Inventory
    inventory: "/manager/inventory",
    inventoryUnits: "/manager/inventory/units",
    inventoryStocks: "/manager/inventory/stocks",
    inventoryPurchases: "/manager/inventory/purchases",
  },
};

const activeClass =
  "bg-primary text-primary-foreground dark:bg-primary/80 dark:text-foreground";
const hoverClass = "hover:bg-accent";

export function AppSidebar({ user }) {
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useMounted();

  const userRole = user?.role;
  const routes = ROUTES[userRole];

  const normalize = (path) => path.replace(/\/+$/, "");
  const isPathActive = (path) =>
    mounted && normalize(pathname) === normalize(path);

  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [isTeamOpen, setIsTeamOpen] = React.useState(false);

  React.useEffect(() => {
    if (mounted) {
      setIsMenuOpen(
        [
          routes.menu,
          routes.menuCategories,
          routes.menuTables,
          routes.addons,
          routes.recipes,
        ].some((route) => isPathActive(route))
      );

      if (userRole === "owner") {
        setIsTeamOpen(
          [routes.teamMembers, routes.teamPermissions].some((route) =>
            isPathActive(route)
          )
        );
      }
    }
  }, [mounted, pathname, routes, userRole]);

  const isParentActive = (parent, subRoutes) =>
    mounted &&
    (normalize(pathname).startsWith(normalize(parent)) ||
      subRoutes.some((r) => normalize(pathname).startsWith(normalize(r))));

  const firstname = user?.name?.split(" ")[0] || "Loading ...";

  return (
    <Sidebar className="w-[10rem]">
      {/* Header */}
      <SidebarHeader className="mx-4 flex items-center justify-between text-xl font-bold">
        <span>{user?.restaurantName}</span>
        <ModeToggle />
      </SidebarHeader>

      {/* Content */}
      <SidebarContent className="flex-1 p-0">
        <ScrollArea className="h-[calc(100vh-9rem)]">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {/* Dashboard */}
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

                {/* Setup / Menu */}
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
                              routes.recipes,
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

                        <SidebarMenuSubItem>
                          <Link
                            href={routes.addons}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted && isPathActive(routes.addons) && activeClass
                            )}
                          >
                            Addons
                          </Link>
                        </SidebarMenuSubItem>

                        <SidebarMenuSubItem>
                          <Link
                            href={routes.recipes}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted && isPathActive(routes.recipes) && activeClass
                            )}
                          >
                            Recipes
                          </Link>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>

                {/* Team */}
                {userRole === "owner" ? (
                  <Collapsible open={isTeamOpen} onOpenChange={setIsTeamOpen}>
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          className={cn(
                            "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isParentActive(routes.teamMembers, [
                                routes.teamMembers,
                                routes.teamPermissions,
                              ]) &&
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
                              routes.inventoryUnits,
                              routes.inventoryStocks,
                              routes.inventoryPurchases,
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
                         <SidebarMenuSubItem>
                          <Link
                            href={routes.inventoryPurchases}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                              hoverClass,
                              mounted &&
                                isPathActive(routes.inventoryPurchases) &&
                                activeClass
                            )}
                          >
                            Purchases
                          </Link>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>

                {/* Settings (Owner only) */}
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

      {/* Footer */}
      <SidebarFooter className="border-t p-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger className="w-full border rounded-lg bg-card dark:bg-accent">
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 transition cursor-pointer",
                hoverClass
              )}
            >
              <Avatar>
                <AvatarImage src={user?.logo} alt="User avatar" />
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
              <ChevronDown className="h-4 w-4 ml-auto" />
            </div>
          </DropdownMenuTrigger>

          <DropdownMenuContent side="top" align="end" sideOffset={8}>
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
