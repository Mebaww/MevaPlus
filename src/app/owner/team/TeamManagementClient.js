"use client";

import React, { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import InviteMembersForm from "@/components/owner/invites/InviteMembersForm";
import InvitationCard from "@/components/owner/invites/InvitaionCard";
import EmployeesCard from "@/components/owner/invites/EmployeesCard";

export default function TeamManagementClient({ invitations, employees }) {
  const [expanded, setExpanded] = useState("");

  return (
    <>
      <InviteMembersForm />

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
                <InvitationCard key={invite.id} invite={invite} />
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
              {employees.map((employee) => (
                <EmployeesCard key={employee.id} member={employee} />
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </>
  );
}
