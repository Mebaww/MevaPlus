import prisma from "@/lib/prisma";
import { isPlainObject, jsonError, jsonSuccess, requireAuth } from "@/lib/api";

const THEMES = new Set(["light", "dark", "system"]);
const LANGUAGES = new Set(["English", "Amharic", "Afaan Oromo"]);

export async function updateUserSettings(req, label = "user") {
  const context = await requireAuth();
  if (context.error) return context.error;

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  if (!isPlainObject(body)) {
    return jsonError("Invalid settings payload", 400);
  }

  const data = {};

  if (body.theme !== undefined) {
    if (typeof body.theme !== "string" || !THEMES.has(body.theme)) {
      return jsonError("Invalid theme", 400);
    }
    data.theme = body.theme;
  }

  if (body.preferredLanguage !== undefined) {
    if (typeof body.preferredLanguage !== "string" || !LANGUAGES.has(body.preferredLanguage)) {
      return jsonError("Invalid preferred language", 400);
    }
    data.preferredLanguage = body.preferredLanguage;
  }

  if (body.notificationsEnabled !== undefined) {
    if (typeof body.notificationsEnabled !== "boolean") {
      return jsonError("notificationsEnabled must be a boolean", 400);
    }
    data.notificationsEnabled = body.notificationsEnabled;
  }

  if (Object.keys(data).length === 0) {
    return jsonError("No supported settings were provided", 400);
  }

  try {
    const updated = await prisma.userSettings.upsert({
      where: { userId: context.user.id },
      update: data,
      create: {
        userId: context.user.id,
        ...data,
      },
    });

    return jsonSuccess(
      { settings: updated },
      { message: "Settings updated successfully" }
    );
  } catch (error) {
    console.error(`Error updating ${label} settings:`, error);
    return jsonError("Error updating settings", 500);
  }
}
