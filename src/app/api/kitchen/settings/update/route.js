import { updateUserSettings } from "@/lib/user-settings";

export async function PATCH(req) {
  return updateUserSettings(req, "kitchen");
}
