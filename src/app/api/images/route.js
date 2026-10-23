import { promises as fs } from "fs";
import path from "path";
import { jsonError, jsonSuccess, requireAuth } from "@/lib/api";

export async function GET() {
  const context = await requireAuth();
  if (context.error) return context.error;

  const dir = path.join(process.cwd(), "public/images/avif");

  try {
    const files = await fs.readdir(dir);
    const avifFiles = files.filter((file) => file.endsWith(".avif"));
    return jsonSuccess(avifFiles);
  } catch (error) {
    if (error.code === "ENOENT") {
      return jsonSuccess([]);
    }
    console.error("Failed to read images:", error);
    return jsonError("Failed to read images", 500);
  }
}
