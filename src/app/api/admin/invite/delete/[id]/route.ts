import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import type { DeleteInviteResponse } from "@/types/api-contracts";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Valid invite ID is required", 400);

  try {
    const deleted = await prisma.invite.deleteMany({
      where: { id, restaurantId: context.restaurantId },
    });

    if (deleted.count !== 1) {
      return jsonError("Invite not found", 404);
    }

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<DeleteInviteResponse>(null, {
      message: "Invite deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting invite:", error);
    return jsonError("Failed to delete invite", 500);
  }
}
