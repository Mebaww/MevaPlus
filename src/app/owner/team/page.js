import TeamManagementClient from "./TeamManagementClient";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function TeamPage() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const invitations = await prisma.invite.findMany({
    where: { businessId },
    orderBy: { createdAt: "desc" },
  });

  const employees = await prisma.user.findMany({
    where: { businessId },
  });

  return (
    <div className="bg-[#f8f9fa] min-h-screen py-10 px-4">
      <div className="max-w-4xl mx-auto bg-white border border-gray-200 shadow-sm rounded-xl p-6 md:p-8">
        <h1 className="text-3xl font-bold text-[#03513e] mb-1">Team Management</h1>
        <p className="text-gray-600 mb-6">Invite and manage employees with assigned roles.</p>

        <TeamManagementClient invitations={invitations} employees={employees} />
      </div>
    </div>
  );
}
