"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Box,
  ChevronDown,
  HandPlatter,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCogIcon,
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

const activeClass =
  "bg-primary text-primary-foreground dark:bg-primary/80 dark:text-foreground";
const hoverClass = "hover:bg-accent";

export function AppSidebar() {
  const pathname = usePathname();
  const mounted = useMounted();
  const router = useRouter();

  const normalize = (path) => path.replace(/\/+$/, "");
  const isPathActive = (path) => {
    if (!mounted) return false;
    return normalize(pathname) === normalize(path);
  };

  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [isTeamOpen, setIsTeamOpen] = React.useState(false);

  React.useEffect(() => {
    if (mounted) {
      setIsMenuOpen(
        isPathActive(ROUTES.menu) ||
          isPathActive(ROUTES.menuCategories) ||
          isPathActive(ROUTES.menuTables)
      );
      setIsTeamOpen(
        isPathActive(ROUTES.teamMembers) || isPathActive(ROUTES.teamPermissions)
      );
    }
  }, [mounted, pathname]);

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
  console.log("User session data:", user);
  return (
    <Sidebar className="w-[10rem]">
      <SidebarHeader className="mx-4 flex items-center justify-between text-xl font-bold">
        <span>{user?.tenantName}</span>
        <ModeToggle />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Dashboard */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href={ROUTES.dashboard}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                      hoverClass,
                      mounted && isPathActive(ROUTES.dashboard) && activeClass
                    )}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Dashboard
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
                          isParentActive(ROUTES.menu, [
                            ROUTES.menu,
                            ROUTES.menuCategories,
                            ROUTES.menuTables,
                          ]) &&
                          activeClass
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
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.menu}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted && isPathActive(ROUTES.menu) && activeClass
                          )}
                        >
                          Dishes
                        </Link>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.menuCategories}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isPathActive(ROUTES.menuCategories) &&
                              activeClass
                          )}
                        >
                          Categories
                        </Link>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.menuTables}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isPathActive(ROUTES.menuTables) &&
                              activeClass
                          )}
                        >
                          Tables
                        </Link>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.addons}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isPathActive(ROUTES.addons) &&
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

              {/* Team Collapsible */}
              <Collapsible open={isTeamOpen} onOpenChange={setIsTeamOpen}>
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      className={cn(
                        "group flex w-full items-center justify-between gap-1 rounded-md px-2 py-1.5 transition",
                        hoverClass,
                        mounted &&
                          isParentActive(ROUTES.teamMembers, [
                            ROUTES.teamMembers,
                            ROUTES.teamPermissions,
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
                          href={ROUTES.teamMembers}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isPathActive(ROUTES.teamMembers) &&
                              activeClass
                          )}
                        >
                          Members
                        </Link>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <Link
                          href={ROUTES.teamPermissions}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                            hoverClass,
                            mounted &&
                              isPathActive(ROUTES.teamPermissions) &&
                              activeClass
                          )}
                        >
                          Permissions
                        </Link>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Inventory */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link
                    href={ROUTES.inventory}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                      hoverClass,
                      mounted && isPathActive(ROUTES.inventory) && activeClass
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
                    href={ROUTES.settings}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 transition",
                      hoverClass,
                      mounted && isPathActive(ROUTES.settings) && activeClass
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
                <span className="font-medium">{user?.name}</span>
                <span className="text-xs text-muted-foreground">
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
                  Pos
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
