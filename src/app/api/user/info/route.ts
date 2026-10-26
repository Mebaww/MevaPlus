import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";
import type { UserInfoResponse } from "@/types/api-contracts";

export async function GET() {
  const session = await getServerSession(authOptions as AuthOptions);
  const userId = Number(session?.user?.id);

  if (!session || !Number.isInteger(userId) || userId <= 0) {
    return jsonError("Unauthorized", 401);
  }

  const include = {
    user: {
      select: {
        id: true,
        name: true,
        email: true,
        personalPhone: true,
        role: true,
      },
    },
  } as const;

  try {
    let preferences = await prisma.userSettings.findUnique({
      where: { userId },
      include,
    });

    // If userSettings don't exist yet, create them on demand.
    if (!preferences) {
      preferences = await prisma.userSettings.create({
        data: { userId },
        include,
      });
    }

    return jsonSuccess<UserInfoResponse>(preferences);
  } catch (error) {
    console.error("Failed to fetch user preferences:", error);
    return jsonError("Failed to fetch preferences", 500);
  }
}
