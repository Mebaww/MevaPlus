import type { Role } from "@prisma/client";
import type { LucideIcon } from "lucide-react";
import {
  ChefHat,
  HandPlatter,
  LayoutDashboard,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

export type WorkspaceGroup = "management" | "operations";

export interface WorkspaceLink {
  id: string;
  label: string;
  href: string;
  description: string;
  icon: LucideIcon;
  roles: readonly Role[];
  group: WorkspaceGroup;
}

/**
 * Single source of truth for cross-workspace navigation.
 *
 * Keep this list focused on top-level workspaces. Sub-pages of a workspace
 * (e.g. waiter tables or delivery) belong to that workspace's own navigation,
 * otherwise the same link shows up twice on the screen.
 */
export const WORKSPACES: readonly WorkspaceLink[] = [
  {
    id: "owner-dashboard",
    label: "Owner Dashboard",
    href: "/owner/dashboard",
    description: "Revenue, analytics, and setup",
    icon: LayoutDashboard,
    roles: ["owner"],
    group: "management",
  },
  {
    id: "owner-setup",
    label: "Menu & Dishes",
    href: "/owner/setup",
    description: "Manage the menu, tables, and add-ons",
    icon: UtensilsCrossed,
    roles: ["owner"],
    group: "management",
  },
  {
    id: "manager-dashboard",
    label: "Manager Dashboard",
    href: "/manager/dashboard",
    description: "Revenue and analytics",
    icon: LayoutDashboard,
    roles: ["manager"],
    group: "management",
  },
  {
    id: "manager-setup",
    label: "Menu & Dishes",
    href: "/manager/setup/dishes",
    description: "Manage the menu, tables, and add-ons",
    icon: UtensilsCrossed,
    roles: ["manager"],
    group: "management",
  },
  {
    id: "waiter",
    label: "Waiter POS",
    href: "/waiter",
    description: "Menu, tables, and delivery orders",
    icon: HandPlatter,
    roles: ["owner", "manager", "cashier", "waiter"],
    group: "operations",
  },
  {
    id: "kitchen",
    label: "Kitchen",
    href: "/kitchen",
    description: "Live kitchen ticket board",
    icon: ChefHat,
    roles: ["owner", "manager", "cashier", "kitchen"],
    group: "operations",
  },
  {
    id: "cashier",
    label: "Cashier",
    href: "/cashier",
    description: "Billing and payments",
    icon: Wallet,
    roles: ["owner", "manager", "cashier"],
    group: "operations",
  },
];

export function getWorkspacesForRole(
  role?: Role | null
): readonly WorkspaceLink[] {
  if (!role) return [];
  return WORKSPACES.filter((workspace) => workspace.roles.includes(role));
}

export function getOperationWorkspaces(
  role?: Role | null
): readonly WorkspaceLink[] {
  return getWorkspacesForRole(role).filter(
    (workspace) => workspace.group === "operations"
  );
}

function normalizePath(path: string): string {
  const normalized = path.replace(/\/+$/, "");
  return normalized || "/";
}

/**
 * A workspace is active for its own route and every nested route, so
 * `/waiter/tables` still highlights the Waiter workspace.
 */
export function isWorkspaceActive(
  pathname: string | null | undefined,
  href: string
): boolean {
  if (!pathname) return false;

  const current = normalizePath(pathname);
  const target = normalizePath(href);

  return current === target || current.startsWith(`${target}/`);
}
