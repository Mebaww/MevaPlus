import { randomBytes } from "crypto";
import type { Role } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import { sendEmail } from "@/lib/email";
import InviteEmployeeEmail from "@/components/email/InviteEmployeeEmail";
import {
  getClientIp,
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
} from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { buildInviteLink, resolveInviteBaseUrl } from "@/lib/invite";
import type { CreateInviteResponse } from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager"];
const INVITABLE_ROLES = new Set(["waiter", "kitchen", "manager", "cashier"]);

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { session, restaurantId } = context;
  const limit = rateLimit(`invite:create:${session.user.id}:${getClientIp(req)}`, {
    windowMs: 60 * 60 * 1000,
    max: 30,
  });
  if (!limit.allowed) {
    return jsonError("Too many invitations. Please try again later.", 429, {
      headers: { "Retry-After": String(limit.retryAfterSeconds) },
    });
  }

  let body: { email?: unknown; role?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; role?: unknown };
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const email = toBoundedString(body.email, { min: 3, max: 100 })?.toLowerCase();
  const role = toBoundedString(body.role, { min: 1, max: 20 });

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("A valid email address is required", 400);
  }
  if (!role || !INVITABLE_ROLES.has(role)) {
    return jsonError("Invalid role", 400);
  }

  if (session.user.role === "manager" && role === "manager") {
    return jsonError("Managers cannot invite other managers", 403);
  }

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, isDeleted: true, restaurantId: true },
    });

    // A deactivated employee may be invited back. Anyone else with this email
    // (including staff of another restaurant) is still off limits.
    const isReinvitableDeletedUser =
      existingUser?.isDeleted === true &&
      existingUser.restaurantId === restaurantId;

    if (existingUser && !isReinvitableDeletedUser) {
      return jsonError("A user with this email already exists", 409);
    }

    const latestInvite = await prisma.invite.findUnique({ where: { email } });
    const now = new Date();

    if (latestInvite) {
      if (latestInvite.restaurantId !== restaurantId) {
        return jsonError("An invitation already exists for this email", 409);
      }
      const isExpired = !latestInvite.expiresAt || now > latestInvite.expiresAt;
      // An accepted invite can be issued again when its account was hard
      // deleted or deactivated (handled above). Active accounts were rejected
      // before we got here.
      if (!isExpired && !latestInvite.accepted) {
        return jsonError("An active invite already exists for this email", 409);
      }
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const invite = latestInvite
      ? await prisma.invite.update({
          where: { id: latestInvite.id },
          data: {
            name: null,
            role: role as Role,
            restaurantId,
            expiresAt,
            accepted: false,
            token,
          },
        })
      : await prisma.invite.create({
          data: {
            email,
            role: role as Role,
            restaurantId,
            expiresAt,
            token,
          },
        });

    const configuredAppUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXTAUTH_URL ||
      process.env.NEXT_PUBLIC_BASE_URL;
    const baseUrl = resolveInviteBaseUrl(
      req.url,
      req.headers,
      configuredAppUrl
    );
    const inviteLink = buildInviteLink(baseUrl, invite.token);

    const emailComponent = InviteEmployeeEmail({
      email,
      role,
      restaurantName: session.user.restaurantName || "Your Restaurant",
      inviteLink,
    });

    let emailSent = true;
    try {
      await sendEmail({
        to: email,
        subject: "You've been invited to MevaPlus!",
        react: emailComponent,
      });
    } catch (emailError) {
      emailSent = false;
      console.warn("Invite email could not be sent:", emailError);
    }

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<CreateInviteResponse>(
      { invite, inviteLink, emailSent },
      { status: 201 }
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return jsonError("An invitation already exists for this email", 409);
    }
    console.error("Invite creation error:", error);
    return jsonError("Failed to create invitation", 500);
  }
}
