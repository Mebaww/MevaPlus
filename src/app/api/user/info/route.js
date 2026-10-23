import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { jsonError, jsonSuccess } from "@/lib/api";

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  if (!session || !userId) {
    return jsonError("Unauthorized", 401);
  }

  try {
    let preferences = await prisma.userSettings.findUnique({
      where: {
        userId: userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            personalPhone: true,
            role: true,
          },
        },
      },
    });

    // If userSettings don't exist yet, create them on demand
    if (!preferences) {
      preferences = await prisma.userSettings.create({
        data: { userId },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              personalPhone: true,
              role: true,
            },
          },
        },
      });
    }

    return jsonSuccess(preferences);
  } catch (error) {
    console.error("Failed to fetch user preferences:", error);
    return jsonError("Failed to fetch preferences", 500);
  }
}
