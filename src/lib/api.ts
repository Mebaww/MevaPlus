import { getServerSession, type AuthOptions, type Session } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/authOptions";

type JsonOptions = {
  status?: number;
  message?: string;
  headers?: HeadersInit;
};

export function jsonSuccess<T = null>(
  data: T = null as T,
  { status = 200, message, headers }: JsonOptions = {}
) {
  const body: { success: true; data: T; message?: string } = { success: true, data };
  if (message) body.message = message;
  return NextResponse.json(body, { status, headers });
}

export function jsonError(
  message: unknown,
  status = 400,
  { details, headers }: { details?: unknown; headers?: HeadersInit } = {}
) {
  const error = typeof message === "string" ? message : "Request failed";
  const body: { success: false; error: string; details?: unknown } = {
    success: false,
    error,
  };
  if (details !== undefined) body.details = details;
  return NextResponse.json(body, { status, headers });
}

export type AuthSuccess = {
  error?: undefined;
  session: Session;
  user: Session["user"];
  restaurantId: number | null;
};

export type AuthFailure = {
  error: NextResponse;
  session?: undefined;
  user?: undefined;
  restaurantId?: undefined;
};

export type AuthResult = AuthSuccess | AuthFailure;

export async function requireAuth(roles: readonly string[] = []): Promise<AuthResult> {
  const session = await getServerSession(authOptions as AuthOptions);

  if (!session?.user?.id) {
    return { error: jsonError("Unauthorized", 401) };
  }

  const user = session.user;

  if (roles.length > 0 && !roles.includes(user.role)) {
    return { error: jsonError("Forbidden", 403) };
  }

  return { session, user, restaurantId: user.restaurantId ?? null };
}

export type TenantResult =
  | (AuthSuccess & { restaurantId: number })
  | AuthFailure;

export async function requireTenant(roles: readonly string[] = []): Promise<TenantResult> {
  const result = await requireAuth(roles);
  if (result.error) return result;

  if (!result.restaurantId) {
    return { error: jsonError("No restaurant assigned to this account", 400) };
  }

  return { ...result, restaurantId: result.restaurantId };
}

export function toPositiveInt(value: unknown): number | null {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) return null;
  return number;
}

export function toNonNegativeNumber(value: unknown): number | null {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return number;
}

export function toBoundedString(
  value: unknown,
  { min = 1, max = 255 }: { min?: number; max?: number } = {}
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) return null;
  return trimmed;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
