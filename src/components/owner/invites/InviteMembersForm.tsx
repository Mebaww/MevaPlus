"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import toast from "react-hot-toast";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { MailPlus } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type { CreateInviteRequest, CreateInviteResponse } from "@/types/api-contracts";

interface InviteMembersFormProps {
  userRole: string;
  onInviteCreated?: (result: CreateInviteResponse) => void;
}

export default function InviteMembersForm({
  userRole,
  onInviteCreated,
}: InviteMembersFormProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!email) {
      return toast.error("Enter an employee email to proceed.");
    }

    if (!role) {
      return toast.error("Select a role to continue.");
    }

    setLoading(true);

    try {
      const result = await api.post<CreateInviteResponse, CreateInviteRequest>(
        "/api/admin/invite/create",
        { email, role: role as CreateInviteRequest["role"] }
      );

      if (result.emailSent) {
        toast.success("Invitation sent successfully!");
      } else {
        toast.error(
          "Invitation created, but the email could not be sent. Use “Copy invite link” on the invitation card to share it.",
          { duration: 8000 }
        );
      }

      setEmail("");
      setRole("");
      onInviteCreated?.(result);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Something went wrong"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-background dark:bg-card p-4 border rounded-lg space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-4 ">
        <Input
          type="email"
          placeholder="Employee email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 bg-white"
        />

        <Select value={role} onValueChange={setRole}>
          <SelectTrigger className="w-full md:w-40 bg-white">
            <SelectValue placeholder="Select role" />
          </SelectTrigger>
          <SelectContent>
            {/* Show "Manager" option only if current user is the owner */}
            {userRole === "owner" && (
              <SelectItem value="manager">Manager</SelectItem>
            )}
            <SelectItem value="cashier">Cashier</SelectItem>
            <SelectItem value="waiter">Waiter</SelectItem>
            <SelectItem value="kitchen">Kitchen</SelectItem>
          </SelectContent>
        </Select>

        <Button
          type="submit"
          disabled={loading}
          className="bg-[#03513e] hover:bg-[#03513ecc] text-white"
        >
          <MailPlus className="w-4 h-4 mr-2" />
          {loading ? "Sending an Invite..." : "Invite"}
        </Button>
      </div>
    </form>
  );
}
