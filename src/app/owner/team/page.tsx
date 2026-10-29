import TeamManagementClient from "./TeamManagementClient";
import prisma from "@/lib/prisma";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function TeamPage() {
  const session = await getServerSession(authOptions as AuthOptions);
  const restaurantId = session?.user?.restaurantId;
  const userRole = session?.user?.role;
  const userId = session?.user?.id;

  if (!restaurantId) {
    return <div className="p-4 text-muted-foreground">Please log in to manage team.</div>;
  }

  const [invitations, employees] = await Promise.all([
    prisma.invite.findMany({
      where: { restaurantId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      where: { restaurantId, isDeleted: false },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        personalPhone: true,
      },
      orderBy: { id: "asc" },
    }),
  ]);

  return (
    <div className="bg-background min-h-screen py-10 px-4">
      <div className="max-w-4xl mx-auto bg-card border shadow-sm rounded-xl p-6 md:p-8">
        <h1 className="text-3xl font-bold text-card-foreground mb-1">
          Team Management
        </h1>
        <p className="text-muted-foreground mb-6">
          Invite and manage employees with assigned roles.
        </p>
        <TeamManagementClient
          invitations={invitations}
          employees={employees}
          userRole={userRole ?? ""}
          userId={userId}
        />
      </div>
    </div>
  );
}
