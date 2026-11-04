import bcrypt from "bcrypt";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { inviteSignupSchema } from "@/lib/schema/auth";
import { getClientIp, jsonError, jsonSuccess } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import type { InviteSignupResponse } from "@/types/api-contracts";

export async function POST(req: NextRequest) {
  const limit = rateLimit(`invite:register:${getClientIp(req)}`, {
    windowMs: 15 * 60 * 1000,
    max: 10,
  });
  if (!limit.allowed) {
    return jsonError("Too many registration attempts. Please try again later.", 429, {
      headers: { "Retry-After": String(limit.retryAfterSeconds) },
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const token =
    body && typeof body === "object" && "token" in body
      ? (body as { token?: unknown }).token
      : undefined;

  if (typeof token !== "string" || token.length < 20 || token.length > 200) {
    return jsonError("Invalid invitation token", 400);
  }

  const parsed = inviteSignupSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Validation failed", 400, {
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const { name, phone, password } = parsed.data;

  try {
    const invite = await prisma.invite.findUnique({
      where: { token },
    });

    if (!invite || invite.accepted) {
      return jsonError("Invalid or already accepted invitation", 400);
    }
    if (invite.expiresAt && new Date() > invite.expiresAt) {
      return jsonError("This invitation has expired. Please contact your manager.", 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: invite.email },
      select: { id: true, isDeleted: true, restaurantId: true },
    });

    // A soft-deleted employee can be re-onboarded by accepting a fresh invite
    // for the same restaurant. Their history (orders, shifts) is preserved.
    const canReactivate =
      existingUser?.isDeleted === true &&
      existingUser.restaurantId === invite.restaurantId;

    if (existingUser && !canReactivate) {
      return jsonError("An account with this email already exists", 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const claimed = await tx.invite.updateMany({
        where: {
          token,
          accepted: false,
          ...(invite.expiresAt ? { expiresAt: { gt: new Date() } } : {}),
        },
        data: { accepted: true, name },
      });

      if (claimed.count !== 1) {
        throw new Error("INVITE_ALREADY_USED");
      }

      const user = existingUser
        ? await tx.user.update({
            where: { id: existingUser.id },
            data: {
              name,
              personalPhone: phone,
              password: hashedPassword,
              role: invite.role,
              restaurantId: invite.restaurantId,
              isDeleted: false,
              deletedAt: null,
              sessionVersion: { increment: 1 },
            },
          })
        : await tx.user.create({
            data: {
              name,
              email: invite.email,
              personalPhone: phone,
              password: hashedPassword,
              role: invite.role,
              restaurantId: invite.restaurantId,
            },
          });

      await tx.userSettings.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      });

      return user;
    });

    return jsonSuccess<InviteSignupResponse>(
      { userId: result.id },
      { message: "User registered successfully" }
    );
  } catch (error) {
    const err = error as { message?: string; code?: string };
    if (err?.message === "INVITE_ALREADY_USED") {
      return jsonError("Invalid or already accepted invitation", 409);
    }
    if (err?.code === "P2002") {
      const target = (error as { meta?: { target?: unknown } }).meta?.target;
      const targetText = Array.isArray(target)
        ? target.join(",")
        : String(target ?? "");
      if (targetText.includes("name")) {
        return jsonError(
          "Another active team member already uses this name",
          409
        );
      }
      return jsonError("An account with this email already exists", 409);
    }
    console.error("Invite registration error:", error);
    return jsonError("Something went wrong during registration", 500);
  }
}
