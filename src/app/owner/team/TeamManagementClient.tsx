"use client";

import React, { useState } from "react";
import { toast } from "react-hot-toast";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import InviteMembersForm from "@/components/owner/invites/InviteMembersForm";
import InvitationCard from "@/components/owner/invites/InvitationCard";
import EmployeesCard from "@/components/owner/invites/EmployeesCard";
import { useRouter } from "next/navigation";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  DeleteInviteResponse,
  DeleteTeamMemberResponse,
  InviteRecord,
  TeamMember,
  UpdateTeamMemberRequest,
  UpdateTeamMemberResponse,
} from "@/types/api-contracts";

interface TeamManagementClientProps {
  invitations: InviteRecord[];
  employees: TeamMember[];
  userRole: string;
  userId?: string;
}

export default function TeamManagementClient({
  invitations,
  employees,
  userRole,
  userId,
}: TeamManagementClientProps) {
  const router = useRouter();
  const [expanded, setExpanded] = useState("");

  const handleEditEmployee = async (id: number, formData: UpdateTeamMemberRequest) => {
    try {
      await api.patch<UpdateTeamMemberResponse, UpdateTeamMemberRequest>(
        `/api/admin/team/edit/${id}`,
        formData
      );
      toast.success("Employee updated");
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to edit employee"));
    }
  };

  const handleRemoveEmployee = async (id: number) => {
    try {
      await api.delete<DeleteTeamMemberResponse>(`/api/admin/team/edit/${id}`);
      toast.success("Employee removed");
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to remove employee"));
      router.refresh();
    }
  };

  const handleInvitationCancel = async (id: number) => {
    try {
      await api.delete<DeleteInviteResponse>(`/api/admin/invite/delete/${id}`);
      toast.success("Invitation removed");
      router.refresh();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to delete invitation"));
    }
  };

  return (
    <>
      <InviteMembersForm userRole={userRole} />
      <Accordion
        type="single"
        collapsible
        value={expanded}
        onValueChange={setExpanded}
        className="mt-8"
      >
        <AccordionItem value="invitations">
          <AccordionTrigger className="text-xl font-semibold text-popover-foreground">
            Invitations
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4">
              {invitations.map((invite) => (
                <InvitationCard
                  key={invite.id}
                  invite={invite}
                  onCancel={handleInvitationCancel}
                />
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="employees">
          <AccordionTrigger className="text-xl font-semibold text-popover-foreground">
            Team Members
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4">
              {employees
                .filter((employee) => employee.role !== "owner") // exclude owners
                .map((employee) => (
                  <EmployeesCard
                    key={employee.id}
                    member={employee}
                    userRole={userRole}
                    handleEditEmployee={handleEditEmployee}
                    handleRemoveEmployee={handleRemoveEmployee}
                    currentUserId={userId}
                  />
                ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </>
  );
}
