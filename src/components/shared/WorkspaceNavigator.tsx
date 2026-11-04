"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Compass,
  LayoutDashboard,
  Utensils,
  Table2,
  Truck,
  ChefHat,
  Wallet,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface WorkspaceNavigatorProps {
  variant?: "button" | "sidebar" | "icon";
  className?: string;
}

const WORKSPACES = [
  {
    label: "POS (Waiter)",
    href: "/waiter",
    icon: Utensils,
    description: "Take dine-in and delivery orders",
  },
  {
    label: "Tables",
    href: "/waiter/tables",
    icon: Table2,
    description: "Floor plan and active visits",
  },
  {
    label: "Delivery",
    href: "/waiter/delivery",
    icon: Truck,
    description: "Delivery orders and menu",
  },
  {
    label: "Kitchen",
    href: "/kitchen",
    icon: ChefHat,
    description: "Live kitchen ticket board",
  },
  {
    label: "Cashier",
    href: "/cashier",
    icon: Wallet,
    description: "Billing and payments",
  },
] as const;

export function WorkspaceNavigator({
  variant = "button",
  className,
}: WorkspaceNavigatorProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const role = session?.user?.role;

  // Only owners and managers have multi-workspace navigation access
  if (role !== "owner" && role !== "manager") {
    return null;
  }

  const isOwner = role === "owner";

  const normalize = (path: string) => path.replace(/\/+$/, "");
  const currentPath = normalize(pathname || "");

  const isActive = (href: string) => {
    const target = normalize(href);
    return (
      currentPath === target ||
      (target !== "/waiter" && currentPath.startsWith(`${target}/`))
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {variant === "sidebar" ? (
          <button
            type="button"
            title="Navigate workspaces"
            aria-label="Navigate workspaces"
            className={cn(
              "flex flex-col items-center justify-center gap-1 cursor-pointer px-2 py-3 w-full rounded-2xl transition-all text-popover-foreground hover:bg-primary/20 hover:text-card-foreground",
              className
            )}
          >
            <Compass className="w-5 h-5 text-primary" />
            <span className="text-[10px] font-medium">Navigate</span>
          </button>
        ) : variant === "icon" ? (
          <Button
            variant="outline"
            size="icon"
            title="Navigate workspaces"
            aria-label="Navigate workspaces"
            className={cn("size-9 rounded-full bg-card", className)}
          >
            <Compass className="h-4 w-4 text-muted-foreground" />
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className={cn(
              "h-9 gap-1.5 rounded-full px-3 text-xs bg-card font-medium text-muted-foreground hover:text-foreground",
              className
            )}
          >
            <Compass className="h-4 w-4 text-primary" />
            <span className="hidden sm:inline">Navigate</span>
            <ChevronDown className="h-3 w-3 opacity-60" />
          </Button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        {isOwner && (
          <>
            <DropdownMenuLabel className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
              Management
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link
                  href="/owner/dashboard"
                  className={cn(
                    "flex items-center gap-2 cursor-pointer text-xs",
                    isActive("/owner/dashboard") && "font-semibold text-primary"
                  )}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Owner Dashboard</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/owner/setup"
                  className={cn(
                    "flex items-center gap-2 cursor-pointer text-xs",
                    isActive("/owner/setup") && "font-semibold text-primary"
                  )}
                >
                  <Utensils className="h-4 w-4" />
                  <span>Menu & Dishes</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuLabel className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
          Workspaces
        </DropdownMenuLabel>
        <DropdownMenuGroup>
          {WORKSPACES.map((workspace) => {
            const Icon = workspace.icon;
            const active = isActive(workspace.href);

            return (
              <DropdownMenuItem key={workspace.href} asChild>
                <Link
                  href={workspace.href}
                  className={cn(
                    "flex items-center justify-between cursor-pointer text-xs",
                    active && "font-semibold text-primary"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span>{workspace.label}</span>
                  </div>
                  {active && (
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  )}
                </Link>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
