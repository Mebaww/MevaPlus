"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClockIcon, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { InviteRecord } from "@/types/api-contracts";

interface InvitationCardProps {
  invite: InviteRecord;
  onCancel?: (id: number) => void;
}

export default function InvitationCard({
  invite,
  onCancel,
}: InvitationCardProps) {
  const statusStyles: Record<"accepted" | "pending", string> = {
    accepted: "bg-green-100 text-green-800",
    pending: "bg-yellow-100 text-yellow-800",
  };

  const expiresInDays = (date: string | Date) => {
    const now = new Date();
    const expiry = new Date(date);
    const diff = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? `${diff} day${diff > 1 ? "s" : ""}` : "Expired";
  };

  // Determine status key for styles
  const statusKey = invite.accepted ? "accepted" : "pending";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-center bg-card border rounded-md p-4 shadow-sm transition">
      <div>
        <p className="text-sm font-medium text-card-foreground break-words">
          {invite.email}
        </p>
        <p className="text-xs text-muted-foreground">{invite.role}</p>
      </div>

      <div className="flex items-center gap-3 justify-end">
        <span
          className={`px-2 py-0.5 text-xs rounded-full font-semibold ${statusStyles[statusKey]}`}
        >
          {statusKey.charAt(0).toUpperCase() + statusKey.slice(1)}
        </span>

        {invite.expiresAt && (
          <Badge variant="outline" className="text-xs flex items-center gap-1">
            <ClockIcon className="w-3 h-3" />{" "}
            {expiresInDays(invite.expiresAt) === "Expired"
              ? "Expired"
              : `Expires in ${expiresInDays(invite.expiresAt)}`}
          </Badge>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost">
              <MoreVertical className="w-4 h-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => onCancel?.(invite.id)}
              className="text-red-500"
            >
              Cancel
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
