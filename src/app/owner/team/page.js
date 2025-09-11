import TeamManagementClient from "./TeamManagementClient";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function TeamPage() {
  const session = await getServerSession(authOptions);
  const restaurantId = session?.user?.restaurantId;

  const invitations = await prisma.invite.findMany({
    where: { restaurantId },
    orderBy: { createdAt: "desc" },
  });

  const employees = await prisma.user.findMany({
    where: { restaurantId },
  });

  return (
    <div className="bg-background min-h-screen py-10 px-4">
      <div className="max-w-4xl mx-auto bg-card border shadow-sm rounded-xl p-6 md:p-8">
        <h1 className="text-3xl font-bold text-card-foreground mb-1">Team Management</h1>
        <p className="text-muted-foreground mb-6">Invite and manage employees with assigned roles.</p>

        <TeamManagementClient invitations={invitations} employees={employees} />
      </div>
    </div>
  );
}
