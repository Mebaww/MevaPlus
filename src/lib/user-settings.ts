import prisma from "@/lib/prisma";
import { isPlainObject, jsonError, jsonSuccess, requireAuth } from "@/lib/api";
import type { UpdateUserSettingsResponse } from "@/types/api-contracts";

const THEMES = new Set(["light", "dark", "system"]);
const LANGUAGE_MAP: Record<string, string> = {
  english: "English",
  amharic: "Amharic",
  "afaan oromo": "Afaan Oromo",
  "afaan_oromo": "Afaan Oromo",
  oromo: "Afaan Oromo",
};

export async function updateUserSettings(req: Request, label: string = "user") {
  const context = await requireAuth();
  if (context.error) return context.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  if (!isPlainObject(body)) {
    return jsonError("Invalid settings payload", 400);
  }

  const payload = body as Record<string, unknown>;
  const data: {
    theme?: string;
    preferredLanguage?: string;
    notificationsEnabled?: boolean;
  } = {};

  if (payload.theme !== undefined) {
    if (typeof payload.theme !== "string" || !THEMES.has(payload.theme)) {
      return jsonError("Invalid theme", 400);
    }
    data.theme = payload.theme;
  }

  if (payload.preferredLanguage !== undefined) {
    if (typeof payload.preferredLanguage !== "string") {
      return jsonError("Invalid preferred language", 400);
    }
    const normalized = LANGUAGE_MAP[payload.preferredLanguage.trim().toLowerCase()];
    if (!normalized) {
      return jsonError("Invalid preferred language", 400);
    }
    data.preferredLanguage = normalized;
  }

  if (payload.notificationsEnabled !== undefined) {
    if (typeof payload.notificationsEnabled !== "boolean") {
      return jsonError("notificationsEnabled must be a boolean", 400);
    }
    data.notificationsEnabled = payload.notificationsEnabled;
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No supported settings were provided", 400);
  }

  const userId = Number(context.user.id);
  if (isNaN(userId)) {
    return jsonError("Invalid user session", 401);
  }

  try {
    const updated = await prisma.userSettings.upsert({
      where: { userId },
      update: data,
      create: {
        userId,
        ...data,
      },
    });

    return jsonSuccess<UpdateUserSettingsResponse>(
      { settings: updated },
      { message: "Settings updated successfully" }
    );
  } catch (error) {
    console.error(`Error updating ${label} settings:`, error);
    return jsonError("Error updating settings", 500);
  }
}
