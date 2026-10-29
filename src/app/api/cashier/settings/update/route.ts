import { updateUserSettings } from "@/lib/user-settings";

export async function PATCH(req: Request) {
  return updateUserSettings(req, "cashier");
}
