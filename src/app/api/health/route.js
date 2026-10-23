import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonSuccess(
      { status: "ok", timestamp: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Health check failed:", error);
    return jsonError("Health check failed", 503, {
      headers: { "Cache-Control": "no-store" },
    });
  }
}
