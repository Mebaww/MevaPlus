import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { inviteSignupSchema } from "@/lib/schema/auth";
import { getClientIp, jsonError, jsonSuccess } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req) {
  const limit = rateLimit(`invite:register:${getClientIp(req)}`, {
    windowMs: 15 * 60 * 1000,
    max: 10,
  });
  if (!limit.allowed) {
    return jsonError("Too many registration attempts. Please try again later.", 429, {
      headers: { "Retry-After": String(limit.retryAfterSeconds) },
    });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  if (typeof body?.token !== "string" || body.token.length < 20 || body.token.length > 200) {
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

  const { name, phone, password, pinCode } = parsed.data;

  try {
    const invite = await prisma.invite.findUnique({
      where: { token: body.token },
    });

    if (!invite || invite.accepted) {
      return jsonError("Invalid or already accepted invitation", 400);
    }
    if (invite.expiresAt && new Date() > invite.expiresAt) {
      return jsonError("This invitation has expired. Please contact your manager.", 400);
    }

    if (invite.role !== "manager" && !/^\d{4,6}$/.test(String(pinCode || ""))) {
      return jsonError("A 4-6 digit PIN is required for this role", 400);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: invite.email },
      select: { id: true },
    });
    if (existingUser) {
      return jsonError("An account with this email already exists", 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const hashedPin = pinCode ? await bcrypt.hash(String(pinCode), 12) : null;

    const result = await prisma.$transaction(async (tx) => {
      const claimed = await tx.invite.updateMany({
        where: {
          token: body.token,
          accepted: false,
          ...(invite.expiresAt ? { expiresAt: { gt: new Date() } } : {}),
        },
        data: { accepted: true, name },
      });

      if (claimed.count !== 1) {
        throw new Error("INVITE_ALREADY_USED");
      }

      const user = await tx.user.create({
        data: {
          name,
          email: invite.email,
          personalPhone: phone,
          password: hashedPassword,
          pinCode: hashedPin,
          role: invite.role,
          restaurantId: invite.restaurantId,
        },
      });

      await tx.userSettings.create({ data: { userId: user.id } });

      return user;
    });

    return jsonSuccess(
      { userId: result.id },
      { message: "User registered successfully" }
    );
  } catch (error) {
    if (error?.message === "INVITE_ALREADY_USED") {
      return jsonError("Invalid or already accepted invitation", 409);
    }
    if (error?.code === "P2002") {
      return jsonError("An account with this email already exists", 409);
    }
    console.error("Invite registration error:", error);
    return jsonError("Something went wrong during registration", 500);
  }
}
