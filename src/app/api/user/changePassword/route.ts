import bcrypt from "bcrypt";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { getClientIp, jsonError, jsonSuccess, requireAuth } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { DEMO_MODE } from "@/lib/demo";
import type {
  ChangePasswordRequest,
  ChangePasswordResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager", "waiter", "cashier", "kitchen"];
const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^a-zA-Z0-9]).{8,50}$/;

export async function POST(req: NextRequest) {
  // One shared password keeps the demo usable for every visitor; letting a
  // visitor rotate it would lock everyone else out until the next re-seed.
  if (DEMO_MODE) {
    return jsonError("Password changes are disabled in the demo workspace.", 403);
  }

  const context = await requireAuth(ALLOWED_ROLES);
  if (context.error) return context.error;

  const userId = Number(context.user.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return jsonError("Invalid user session", 401);
  }

  const limit = rateLimit(`password:${userId}:${getClientIp(req)}`, {
    windowMs: 15 * 60 * 1000,
    max: 5,
  });
  if (!limit.allowed) {
    return jsonError("Too many password change attempts. Try again later.", 429);
  }

  let body: Partial<ChangePasswordRequest>;
  try {
    body = (await req.json()) as Partial<ChangePasswordRequest>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const { oldPassword, newPassword } = body;

  if (typeof oldPassword !== "string" || typeof newPassword !== "string") {
    return jsonError("Old and new passwords are required", 400);
  }
  if (!PASSWORD_PATTERN.test(newPassword)) {
    return jsonError(
      "Password must be 8-50 characters and include uppercase, lowercase, number, and special character",
      400
    );
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { password: true, isDeleted: true },
    });

    if (!dbUser || dbUser.isDeleted || !dbUser.password) {
      return jsonError("User not found", 404);
    }

    const isMatch = await bcrypt.compare(oldPassword, dbUser.password);
    if (!isMatch) return jsonError("Old password is incorrect", 400);

    if (await bcrypt.compare(newPassword, dbUser.password)) {
      return jsonError("New password must be different from the old password", 400);
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        sessionVersion: { increment: 1 },
      },
    });

    return jsonSuccess<ChangePasswordResponse>(null, {
      message: "Password updated successfully. Other sessions have been signed out.",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return jsonError("Failed to change password", 500);
  }
}
