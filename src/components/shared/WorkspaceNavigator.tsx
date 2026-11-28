"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Compass, ChevronDown } from "lucide-react";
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
import {
  getWorkspacesForRole,
  isWorkspaceActive,
  type WorkspaceLink,
} from "@/lib/workspaces";

interface WorkspaceNavigatorProps {
  className?: string;
}

function WorkspaceItem({
  workspace,
  active,
}: {
  workspace: WorkspaceLink;
  active: boolean;
}) {
  const Icon = workspace.icon;

  return (
    <DropdownMenuItem asChild>
      <Link
        href={workspace.href}
        title={workspace.description}
        className={cn(
          "flex cursor-pointer items-center justify-between gap-2 text-xs",
          active && "font-semibold text-primary"
        )}
      >
        <span className="flex items-center gap-2">
          <Icon
            className={cn(
              "h-4 w-4",
              active ? "text-primary" : "text-muted-foreground"
            )}
          />
          <span>{workspace.label}</span>
        </span>
        {active && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
      </Link>
    </DropdownMenuItem>
  );
}

export function WorkspaceNavigator({ className }: WorkspaceNavigatorProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const workspaces = getWorkspacesForRole(session?.user?.role);

  // Nothing to navigate between for single-workspace roles (waiter/kitchen).
  if (workspaces.length <= 1) {
    return null;
  }

  const management = workspaces.filter(
    (workspace) => workspace.group === "management"
  );
  const operations = workspaces.filter(
    (workspace) => workspace.group === "operations"
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          title="Navigate workspaces"
          aria-label="Navigate workspaces"
          className={cn(
            "h-9 gap-1.5 rounded-full px-3 text-xs bg-card font-medium text-muted-foreground hover:text-foreground",
            className
          )}
        >
          <Compass className="h-4 w-4 text-primary" />
          <span className="hidden sm:inline">Navigate</span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        {management.length > 0 && (
          <>
            <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Management
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              {management.map((workspace) => (
                <WorkspaceItem
                  key={workspace.id}
                  workspace={workspace}
                  active={isWorkspaceActive(pathname, workspace.href)}
                />
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Workspaces
        </DropdownMenuLabel>
        <DropdownMenuGroup>
          {operations.map((workspace) => (
            <WorkspaceItem
              key={workspace.id}
              workspace={workspace}
              active={isWorkspaceActive(pathname, workspace.href)}
            />
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
