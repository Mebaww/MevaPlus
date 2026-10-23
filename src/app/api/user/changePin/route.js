import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { getClientIp, jsonError, jsonSuccess, requireAuth } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";

const ALLOWED_ROLES = ["owner", "waiter", "cashier", "kitchen", "manager"];

export async function POST(req) {
  const context = await requireAuth(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { user } = context;
  const limit = rateLimit(`pin:${user.id}:${getClientIp(req)}`, {
    windowMs: 15 * 60 * 1000,
    max: 5,
  });
  if (!limit.allowed) {
    return jsonError("Too many PIN change attempts. Try again later.", 429);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const newPin = String(body?.newPin || "");
  const oldPin = body?.oldPin === undefined ? null : String(body.oldPin);

  if (!/^\d{4,6}$/.test(newPin)) {
    return jsonError("PIN must be 4 to 6 digits", 400);
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { pinCode: true, isDeleted: true },
    });

    if (!dbUser || dbUser.isDeleted) return jsonError("User not found", 404);

    if (dbUser.pinCode) {
      if (!oldPin) return jsonError("Current PIN is required", 400);
      if (!(await bcrypt.compare(oldPin, dbUser.pinCode))) {
        return jsonError("Current PIN is incorrect", 400);
      }
    }

    const hashedPin = await bcrypt.hash(newPin, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { pinCode: hashedPin },
    });

    return jsonSuccess(null, { message: "PIN updated successfully" });
  } catch (error) {
    console.error("Change PIN error:", error);
    return jsonError("Failed to update PIN", 500);
  }
}
