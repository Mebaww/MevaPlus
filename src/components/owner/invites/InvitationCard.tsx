"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClockIcon, Copy, MoreVertical } from "lucide-react";
import toast from "react-hot-toast";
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

type InviteStatus = "accepted" | "pending" | "expired";

export default function InvitationCard({
  invite,
  onCancel,
}: InvitationCardProps) {
  const statusStyles: Record<InviteStatus, string> = {
    accepted: "bg-green-100 text-green-800",
    pending: "bg-yellow-100 text-yellow-800",
    expired: "bg-gray-100 text-gray-600",
  };

  const statusLabels: Record<InviteStatus, string> = {
    accepted: "Accepted",
    pending: "Pending",
    expired: "Expired",
  };

  const expiresInDays = (date: string | Date) => {
    const now = new Date();
    const expiry = new Date(date);
    const diff = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? `${diff} day${diff > 1 ? "s" : ""}` : "Expired";
  };

  const isExpired = new Date(invite.expiresAt).getTime() <= Date.now();
  const statusKey: InviteStatus = invite.accepted
    ? "accepted"
    : isExpired
      ? "expired"
      : "pending";

  const handleCopyLink = async () => {
    try {
      const link = `${window.location.origin}/invite/register?token=${encodeURIComponent(
        invite.token
      )}`;
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied");
    } catch {
      toast.error("Could not copy the invite link");
    }
  };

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
          {statusLabels[statusKey]}
        </span>

        {invite.expiresAt && !invite.accepted && (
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
            {statusKey === "pending" && (
              <DropdownMenuItem onClick={handleCopyLink}>
                <Copy className="w-4 h-4 mr-2" />
                Copy invite link
              </DropdownMenuItem>
            )}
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
