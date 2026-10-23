import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";

export async function DELETE(req, { params }) {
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

    return jsonSuccess(null, { message: "Invite deleted successfully" });
  } catch (error) {
    console.error("Error deleting invite:", error);
    return jsonError("Failed to delete invite", 500);
  }
}
