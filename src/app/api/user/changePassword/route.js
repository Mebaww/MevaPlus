import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { getClientIp, jsonError, jsonSuccess, requireAuth } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";

const ALLOWED_ROLES = ["owner", "manager", "waiter", "cashier", "kitchen"];
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^a-zA-Z0-9]).{8,50}$/;

export async function POST(req) {
  const context = await requireAuth(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { user } = context;
  const limit = rateLimit(`password:${user.id}:${getClientIp(req)}`, {
    windowMs: 15 * 60 * 1000,
    max: 5,
  });
  if (!limit.allowed) {
    return jsonError("Too many password change attempts. Try again later.", 429);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const oldPassword = body?.oldPassword;
  const newPassword = body?.newPassword;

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
      where: { id: user.id },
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
      where: { id: user.id },
      data: {
        password: hashedPassword,
        sessionVersion: { increment: 1 },
      },
    });

    return jsonSuccess(null, {
      message: "Password updated successfully. Other sessions have been signed out.",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return jsonError("Failed to change password", 500);
  }
}
